/**
 * Phần 8 — lỗi của số phải trả khách / khoản trừ / phiếu đối trừ → câu tiếng Việt. Như `errors.ts`: câu tiếng Việt của
 * BE (`messages_vi`: `refusal.payable.*`, `refusal.credit.*`, `refusal.offset.*`) thắng; câu FE theo mã là dự phòng.
 */

import { PAYABLE_CHOICE_REFUSALS } from "@/constants/labels-payment-credit";
import { ApiError } from "@/lib/api/error";

import { paymentErrorMessage } from "./errors";

/** Dữ liệu đã đổi (người khác ghi trước, khoản trừ đã dùng / đã chuyển): tải lại trước khi cho thao tác tiếp. */
export const CREDIT_STALE_CODES = [
  "OPTIMISTIC_LOCK",
  "CUSTOMER_PAYABLE_NOT_FOUND",
  "CUSTOMER_PAYABLE_CHOICE_NOT_ALLOWED",
  "CUSTOMER_CREDIT_NOT_OPEN",
  "OFFSET_RECEIPT_EXCEEDS_CREDIT",
  "PAYMENT_RECEIPT_EXCEEDS_OUTSTANDING",
  "INSTALLMENT_NOT_PAYABLE",
] as const;

/**
 * Câu lỗi của một lệnh P8. 409 CUSTOMER_PAYABLE_CHOICE_NOT_ALLOWED kèm `details.reason` (ALREADY_CREDIT | CANCELLED |
 * NOTHING_TO_REFUND) → câu theo lý do khi BE không kèm câu tiếng Việt.
 */
export function creditErrorMessage(error: unknown): string {
  if (error instanceof ApiError && error.code === "CUSTOMER_PAYABLE_CHOICE_NOT_ALLOWED") {
    const reason = error.details?.reason;
    const byReason = typeof reason === "string" ? PAYABLE_CHOICE_REFUSALS[reason] : undefined;
    if (byReason) return byReason;
  }
  return paymentErrorMessage(error);
}
