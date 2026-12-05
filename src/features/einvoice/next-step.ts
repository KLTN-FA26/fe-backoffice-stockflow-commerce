/**
 * Việc kế tiếp của hoá đơn (WF05) — nút trên toast sau khi Kế toán phát hành: sang thu tiền của đơn ("Lịch thu của khách",
 * các đợt của đơn — route sẵn có `installments/orders/{id}`). Thứ tự giao kết quả → hoá đơn → thu tiền là luồng WF05 của
 * chủ dự án; docs 21 BR-11: hoá đơn KHÔNG đổi đợt thanh toán / công nợ, nên đây chỉ là lối đi, không phải điều kiện.
 * Chỉ khi hoá đơn đã `ISSUED` (đang gửi nhà cung cấp thì chưa) và người dùng xem được đợt thanh toán (UI-only).
 */

import { TOAST_MESSAGES } from "@/constants";
import { PAYMENT_INSTALLMENT_PERMISSIONS, PAYMENT_ROUTES } from "@/constants/payment";

import type { PermissionCode } from "@/lib/auth";
import type { ToastActionSpec } from "@/components/shared/Toast";
import type { EInvoice } from "./types";

export function issuedEInvoiceAction(
  invoice: Pick<EInvoice, "status" | "orderId">,
  can: (code: PermissionCode) => boolean,
): ToastActionSpec | undefined {
  if (invoice.status !== "ISSUED" || !can(PAYMENT_INSTALLMENT_PERMISSIONS.viewPage))
    return undefined;
  return {
    label: TOAST_MESSAGES.nextStep.openInstallments,
    href: PAYMENT_ROUTES.installments.ofOrder(invoice.orderId),
  };
}

/** Id toast của một hoá đơn: phát hành lại thay toast cũ, không chồng. */
export const eInvoiceIssuedToastId = (invoiceId: string) => `einvoice-issued:${invoiceId}`;
