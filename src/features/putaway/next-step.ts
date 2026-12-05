/**
 * Việc kế tiếp sau khi cất một thùng (WF03): nút trên toast "Đã cất thùng …" mở phiếu nhận của thùng đó, trong tab theo
 * kho, với dòng nhận của thùng được làm nổi (`?highlight=<id dòng>`).
 */

import {
  ADMIN_ROUTES,
  GOODS_RECEIPT_PERMISSIONS,
  ROW_HIGHLIGHT_PARAM,
  TOAST_MESSAGES,
  WORKSPACE_PATHS,
} from "@/constants";

import type { PermissionCode } from "@/lib/auth";
import type { ToastActionSpec } from "@/components/shared/Toast";
import type { PutawayTask } from "./types";

/**
 * Nút "Xem phiếu nhận →". Không có phiếu (thùng gỡ cách ly: `goodsReceiptId` null) hoặc người dùng không xem được phiếu
 * nhận (UI-only — BE kiểm lại) → không có nút. Có mã kho thì vào phiếu trong tab theo kho; thiếu thì trang Phiếu nhận
 * chung. Có `goodsReceiptLineId` thì kèm `?highlight=` để dòng của thùng nổi lên ở bảng dòng nhận.
 */
export function receiptOfTaskAction(
  task: Pick<PutawayTask, "goodsReceiptId" | "goodsReceiptLineId" | "warehouseCode">,
  can: (code: PermissionCode) => boolean,
): ToastActionSpec | undefined {
  const receiptId = task.goodsReceiptId;
  if (!receiptId) return undefined;
  if (!can(GOODS_RECEIPT_PERMISSIONS.viewPage) || !can(GOODS_RECEIPT_PERMISSIONS.read))
    return undefined;
  const base = task.warehouseCode
    ? ADMIN_ROUTES.warehouseMap.page(
        task.warehouseCode,
        WORKSPACE_PATHS.receivingReceipt(receiptId),
      )
    : ADMIN_ROUTES.receipts.detail(receiptId);
  const href = task.goodsReceiptLineId
    ? `${base}?${ROW_HIGHLIGHT_PARAM}=${encodeURIComponent(task.goodsReceiptLineId)}`
    : base;
  return { label: TOAST_MESSAGES.nextStep.viewReceipt, href };
}

/** Id toast theo phiếu: cất thùng kế tiếp của cùng phiếu thay toast cũ, không chồng nhiều nút. */
export const putawayToastId = (task: Pick<PutawayTask, "id" | "goodsReceiptId">) =>
  `putaway-confirmed:${task.goodsReceiptId ?? task.id}`;
