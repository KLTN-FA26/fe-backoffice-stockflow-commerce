/**
 * Việc kế tiếp của giao dịch ngân hàng (WF05) — nút trên toast sau khi Kế toán gán giao dịch vào đợt: "phiếu thu đã được
 * lập" (docs 15 §4.2, BR-02) → danh sách "Phiếu thu", nổi phiếu vừa lập từ giao dịch. Chỉ khi giao dịch đã có phiếu và người
 * dùng xem được phiếu thu (UI-only — BE kiểm lại).
 */

import { ROW_HIGHLIGHT_PARAM, TOAST_MESSAGES } from "@/constants";
import { PAYMENT_RECEIPT_PERMISSIONS, PAYMENT_ROUTES } from "@/constants/payment";

import type { PermissionCode } from "@/lib/auth";
import type { ToastActionSpec } from "@/components/shared/Toast";
import type { BankTransaction } from "./types";

export function assignedTransactionAction(
  transaction: Pick<BankTransaction, "receiptId">,
  can: (code: PermissionCode) => boolean,
): ToastActionSpec | undefined {
  if (!transaction.receiptId || !can(PAYMENT_RECEIPT_PERMISSIONS.viewPage)) return undefined;
  return {
    label: TOAST_MESSAGES.nextStep.openPaymentReceipts,
    href: `${PAYMENT_ROUTES.receipts.list}?${ROW_HIGHLIGHT_PARAM}=${encodeURIComponent(transaction.receiptId)}`,
  };
}

/** Id toast của một giao dịch: gán lại thay toast cũ, không chồng. */
export const bankTransactionAssignedToastId = (transactionId: string) =>
  `bank-transaction-assigned:${transactionId}`;
