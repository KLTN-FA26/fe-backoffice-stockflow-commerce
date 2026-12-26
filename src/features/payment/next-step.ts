/**
 * Việc kế tiếp của hoàn tiền (WF05) — nút trên toast sau khi Kế toán ghi nhận đã hoàn (docs 15 §4.5 bước 16): sang "Tiến
 * độ hoàn tiền", nổi đơn vừa ghi (khoá dòng của danh sách là mã đơn). Chỉ khi người dùng xem được trang (UI-only).
 */

import { PAYMENT_REFUND_PERMISSIONS, ROW_HIGHLIGHT_PARAM, TOAST_MESSAGES } from "@/constants";
import { PAYMENT_ROUTES } from "@/constants/payment";

import type { PermissionCode } from "@/lib/auth";
import type { ToastActionSpec } from "@/components/shared/Toast";

export function recordedRefundAction(
  refund: { orderId: string },
  can: (code: PermissionCode) => boolean,
): ToastActionSpec | undefined {
  if (!can(PAYMENT_REFUND_PERMISSIONS.viewPage)) return undefined;
  return {
    label: TOAST_MESSAGES.nextStep.openRefundList,
    href: `${PAYMENT_ROUTES.refunds.list}?${ROW_HIGHLIGHT_PARAM}=${encodeURIComponent(refund.orderId)}`,
  };
}

/** Id toast của một đơn: ghi nhận tiếp thay toast cũ, không chồng. */
export const refundRecordedToastId = (orderId: string) => `refund-recorded:${orderId}`;
