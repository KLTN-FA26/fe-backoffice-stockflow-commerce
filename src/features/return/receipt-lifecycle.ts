import { GOODS_RECEIPT_PERMISSIONS } from "@/constants/permissions";
import { RETURN_RECEIPT_APPROVAL_PERMISSIONS } from "@/constants/returns";

import type { ReturnReceipt } from "./types";
import type { ReturnReceiptReadStatus } from "@/constants/returns";
import type { PermissionCode } from "@/lib/auth/me-permissions";

type Can = (code: PermissionCode) => boolean;

/** Phiếu hàng hoàn: DRAFT → CLOSED (xác nhận) / CANCELLED; không qua duyệt, không putaway (BE `ReturnReceipt`). */
export const RETURN_RECEIPT_TRANSITIONS: Readonly<
  Record<ReturnReceiptReadStatus, readonly ReturnReceiptReadStatus[]>
> = {
  DRAFT: ["CLOSED", "CANCELLED"],
  PENDING_APPROVAL: [],
  CONFIRMED: [],
  IN_PUTAWAY: [],
  CLOSED: [],
  CANCELLED: [],
  UNKNOWN: [],
};

/** `loose` = ghi / gỡ hàng lẻ không nhãn (WF-05 TH-4). */
export type ReturnReceiptAction = "scan" | "remove" | "loose" | "confirm" | "cancel";

/**
 * Phiếu nhập kho 01-VT của phiếu hàng hoàn (BE `feat/business-documents` #3): chỉ khi phiếu đã xác nhận (BE 409
 * `INVALID_RECEIPT_TRANSITION` trước đó). Quyền đọc (`procurement-goods-receipts:READ`) do nút kiểm — owner 2026-11-23:
 * Kế toán xem và in được, nhưng không có thao tác sửa nào (các thao tác trên cần UPDATE).
 */
export function returnReceiptVoucherReady(receipt: { status: ReturnReceiptReadStatus }): boolean {
  return (
    receipt.status === "CONFIRMED" || receipt.status === "IN_PUTAWAY" || receipt.status === "CLOSED"
  );
}

export function allowedReturnReceiptActions(
  receipt: {
    status: ReturnReceiptReadStatus;
    cartons: readonly unknown[];
    looseLines?: readonly unknown[] | null;
    returnRequestId?: string | null;
  },
  can: Can,
): ReturnReceiptAction[] {
  if (receipt.status !== "DRAFT" || !can(GOODS_RECEIPT_PERMISSIONS.update)) return [];
  const hasCartons = receipt.cartons.length > 0;
  const hasLoose = (receipt.looseLines?.length ?? 0) > 0;
  const actions: ReturnReceiptAction[] = ["scan"];
  if (hasCartons) actions.push("remove");
  // Hàng lẻ chỉ trên phiếu của một yêu cầu trả hàng — chuyến bên vận chuyển hoàn về thì hàng về trong thùng
  // (BE `ReturnReceipt.recordLoose` → INVALID_RECEIPT_TRANSITION)
  if (receipt.returnRequestId) actions.push("loose");
  // INVALID_RECEIPT_TRANSITION khi phiếu không có thùng lẫn hàng lẻ (BE `ReturnReceipt.confirm`). Phiếu cần Quản lý kho
  // (WF-05 Q-18) vẫn hiện nút — màn khoá nút và nói lý do theo `returnReceiptConfirmBlock`
  if (hasCartons || hasLoose) actions.push("confirm");
  actions.push("cancel");
  return actions;
}

/** Thùng về đã mở / rỗng (WF-05 TH-4, Q-18): BE đánh `opened`, hoặc số đếm thật ít hơn nhãn. */
export const cartonOpened = (carton: {
  opened?: boolean | null;
  countedQuantity?: number | null;
  quantity: number;
}): boolean =>
  carton.opened === true ||
  (carton.countedQuantity != null && carton.countedQuantity < carton.quantity);

/**
 * Phiếu có thùng mở hoặc hàng lẻ → chỉ Quản lý kho xác nhận, và khác người đếm (WF-05 Q-18). BE tính sẵn
 * `managerConfirmationRequired` — FE theo cờ đó; cờ vắng (BE cũ) thì suy từ thùng / hàng lẻ như BE
 * `ReturnReceipt.needsManagerConfirmation`.
 */
export function needsManagerConfirmation(
  receipt: Pick<ReturnReceipt, "cartons" | "looseLines" | "managerConfirmationRequired">,
): boolean {
  if (receipt.managerConfirmationRequired != null) return receipt.managerConfirmationRequired;
  return receipt.cartons.some(cartonOpened) || (receipt.looseLines?.length ?? 0) > 0;
}

export type ReturnReceiptConfirmBlock = "managerRequired" | "selfConfirmation";

/**
 * Vì sao nút "Xác nhận nhập" khoá (WF-05 Q-18; BE `RETURN_RECEIPT_MANAGER_CONFIRMATION_REQUIRED` /
 * `RETURN_RECEIPT_SELF_CONFIRMATION`): phiếu có thùng mở / hàng lẻ mà người bấm không có quyền duyệt phiếu nhập hàng hoàn,
 * hoặc chính người bấm đã quét thùng / ghi hàng lẻ trên phiếu. Đây là kiểm quyền, không phải trạng thái mới. `null` = bấm
 * được. UI-only — BE kiểm lại.
 */
export function returnReceiptConfirmBlock(
  receipt: Pick<ReturnReceipt, "cartons" | "looseLines" | "managerConfirmationRequired">,
  can: Can,
  userId: string | null,
): ReturnReceiptConfirmBlock | null {
  if (!needsManagerConfirmation(receipt)) return null;
  if (!can(RETURN_RECEIPT_APPROVAL_PERMISSIONS.approve)) return "managerRequired";
  if (!userId) return null;
  // BE `ReturnReceipt.countedBy`: quét thùng, đếm lại thùng, hoặc ghi hàng lẻ
  const counted =
    receipt.cartons.some((carton) => carton.scannedBy === userId || carton.countedBy === userId) ||
    (receipt.looseLines ?? []).some((line) => line.recordedBy === userId);
  return counted ? "selfConfirmation" : null;
}
