/**
 * Việc kế tiếp của phiếu nhập hàng hoàn (WF05) — nút trên toast sau khi kho xác nhận phiếu, theo docs 17:
 * - Phiếu của **yêu cầu trả hàng** (§4.10 bước 39-40): hàng đã về → Sale / Kế toán xử lý hoàn tiền trên yêu cầu → danh
 *   sách "Trả hàng", nổi yêu cầu đó.
 * - Phiếu của **lô hãng hoàn về** (§4.15 bước 63-64): kho xác nhận phiếu → đơn treo `DELIVERY_FAILED`, Sale ghi quyết định
 *   trên ca → "Ca giao thất bại" (ca vừa được BE chạm tới nên đứng đầu danh sách; FE chưa biết id ca nên không nổi dòng).
 * Chỉ khi người dùng vào được trang đích (UI-only — BE kiểm lại); không thì toast thường.
 */

import { ADMIN_ROUTES, ORDER_PERMISSIONS, ROW_HIGHLIGHT_PARAM, TOAST_MESSAGES } from "@/constants";
import { PAYMENT_REFUND_PERMISSIONS, PAYMENT_ROUTES } from "@/constants/payment";
import { RETURN_ROUTES, RMA_PERMISSIONS } from "@/constants/returns";

import type { PermissionCode } from "@/lib/auth";
import type { ToastActionSpec } from "@/components/shared/Toast";
import type { ReturnReceipt, ReturnRequest } from "./types";

export function confirmedReturnReceiptAction(
  receipt: Pick<ReturnReceipt, "returnRequestId" | "shipmentId">,
  can: (code: PermissionCode) => boolean,
): ToastActionSpec | undefined {
  if (receipt.returnRequestId) {
    if (!can(RMA_PERMISSIONS.viewPage)) return undefined;
    return {
      label: TOAST_MESSAGES.nextStep.openReturns,
      href: `${RETURN_ROUTES.list}?${ROW_HIGHLIGHT_PARAM}=${encodeURIComponent(receipt.returnRequestId)}`,
    };
  }
  if (receipt.shipmentId && can(ORDER_PERMISSIONS.read)) {
    return {
      label: TOAST_MESSAGES.nextStep.openDeliveryFailures,
      href: ADMIN_ROUTES.orders.deliveryFailures,
    };
  }
  return undefined;
}

/**
 * Kế toán duyệt hoàn tiền (docs 17 §4.10 bước 40, docs 15 §4.5): phần không cấn trừ được vào đợt còn nợ phải chuyển trả
 * khách → màn hoàn tiền của đơn, nơi ghi đã chuyển. Cấn trừ hết hoặc 0 đồng thì không còn gì để làm ở đó.
 */
export function approvedSettlementAction(
  ret: Pick<ReturnRequest, "orderId" | "resolution">,
  can: (code: PermissionCode) => boolean,
): ToastActionSpec | undefined {
  if ((ret.resolution?.refundedAmount ?? 0) <= 0) return undefined;
  if (!can(PAYMENT_REFUND_PERMISSIONS.viewPage)) return undefined;
  return {
    label: TOAST_MESSAGES.nextStep.openRefunds,
    href: PAYMENT_ROUTES.refunds.ofOrder(ret.orderId),
  };
}

/** Id toast của một phiếu: xác nhận lại thay toast cũ, không chồng. */
export const returnReceiptConfirmedToastId = (receiptId: string) =>
  `return-receipt-confirmed:${receiptId}`;
