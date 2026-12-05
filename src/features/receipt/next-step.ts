/**
 * Việc kế tiếp của phiếu nhận (WF03): nút trên toast sau khi xác nhận nhập kho đưa người làm sang màn Cất hàng của kho,
 * lọc sẵn nhiệm vụ của phiếu đó (docs 05 §4.2 "theo phiếu").
 */

import {
  ADMIN_ROUTES,
  PUTAWAY_TASK_PERMISSIONS,
  RECEIPT_STATUS,
  TOAST_MESSAGES,
} from "@/constants";

import type { PermissionCode } from "@/lib/auth";
import type { ToastActionSpec } from "@/components/shared/Toast";
import type { GoodsReceipt } from "./types";

/**
 * Màn Cất hàng lọc theo một phiếu. Có mã kho (= prefix) thì vào thẳng tab theo kho; thiếu thì route cũ tra id kho ra
 * prefix. Màn đã lọc sẵn đúng nhiệm vụ của phiếu nên không kèm `?highlight=`.
 */
export function putawayHrefOfReceipt(
  receipt: Pick<GoodsReceipt, "id" | "warehouseId" | "warehouseCode">,
): string {
  return receipt.warehouseCode
    ? ADMIN_ROUTES.warehouseMap.putawayForReceipt(receipt.warehouseCode, receipt.id)
    : ADMIN_ROUTES.putaway.byReceipt(receipt.warehouseId, receipt.id);
}

/**
 * Nút "Cất hàng theo phiếu →" của toast "Đã xác nhận nhập kho": chỉ khi phiếu vừa sang `In Putaway` (có thùng chờ cất)
 * và người dùng vào được màn Cất hàng (UI-only — BE kiểm lại). Không thì toast thường.
 */
export function confirmedReceiptAction(
  receipt: Pick<GoodsReceipt, "id" | "status" | "warehouseId" | "warehouseCode">,
  can: (code: PermissionCode) => boolean,
): ToastActionSpec | undefined {
  if (receipt.status !== RECEIPT_STATUS.IN_PUTAWAY || !can(PUTAWAY_TASK_PERMISSIONS.viewPage))
    return undefined;
  return { label: TOAST_MESSAGES.nextStep.openPutaway, href: putawayHrefOfReceipt(receipt) };
}

/** Id toast của một phiếu: xác nhận lại / tạo lại thay toast cũ, không chồng. */
export const receiptConfirmedToastId = (receiptId: string) => `receipt-confirmed:${receiptId}`;
