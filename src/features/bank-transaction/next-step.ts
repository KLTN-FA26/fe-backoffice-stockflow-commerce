/**
 * Việc kế tiếp của giao dịch ngân hàng (WF05) — nút trên toast sau khi Kế toán gán giao dịch vào đợt: phiếu thu đã được lập
 * (docs 15 §4.2, BR-02) → chính phiếu vừa lập. Chỉ khi giao dịch đã có phiếu và người dùng xem được phiếu thu (UI-only — BE
 * kiểm lại). Giao dịch chờ kế tiếp nằm ở dòng kết quả của trang (`useNextBankTransaction`).
 */

import { TOAST_MESSAGES } from "@/constants";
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
    label: TOAST_MESSAGES.nextStep.openPaymentReceipt,
    href: PAYMENT_ROUTES.receipts.detail(transaction.receiptId),
  };
}

/** Id toast của một giao dịch: gán lại thay toast cũ, không chồng. */
export const bankTransactionAssignedToastId = (transactionId: string) =>
  `bank-transaction-assigned:${transactionId}`;
