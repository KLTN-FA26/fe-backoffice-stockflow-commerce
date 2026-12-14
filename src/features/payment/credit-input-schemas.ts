/**
 * Phần 8 — schema nhập liệu: ghi lựa chọn của khách (TT-11), khách đổi ý (docs 15 §4.5 bước 16b), phiếu thu đối trừ
 * (docs 15 §4.2 bước 6c, BR-36). Tách khỏi DTO (`credit-schemas.ts`).
 */

import { z } from "zod";

import { CUSTOMER_CREDIT_LABELS, OFFSET_RECEIPT_LABELS } from "@/constants/labels-payment-credit";
import { PAYABLE_CHOICES, PAYMENT_LIMITS } from "@/constants/payment";

import { note, wholeAmount } from "./input-schemas";

/** TT-11: Sale ghi lựa chọn — hoàn hoặc giữ làm khoản trừ; ghi chú tuỳ chọn ≤ 500 (BE `ChoiceRequest`). */
export const payableChoiceInputSchema = z.object({
  choice: z.enum(PAYABLE_CHOICES),
  note: z
    .string()
    .trim()
    .max(PAYMENT_LIMITS.choiceNoteMax, `Tối đa ${PAYMENT_LIMITS.choiceNoteMax} ký tự`),
});

const C = CUSTOMER_CREDIT_LABELS.conversion;

/** Khách đổi ý: lý do bắt buộc ≤ 500 (BE `RefundConversionRequest`). */
export const creditRefundConversionInputSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(1, C.reasonRequired)
    .max(PAYMENT_LIMITS.conversionReasonMax, C.reasonTooLong(PAYMENT_LIMITS.conversionReasonMax)),
});

const O = OFFSET_RECEIPT_LABELS;

/**
 * Phiếu thu đối trừ — một khoản trừ, một đợt, một số tiền. `maxOf` tra trần của cặp (khoản trừ, đợt) đã tải: min(còn lại
 * của khoản trừ, còn phải thu của đợt); cặp chưa tải → bỏ qua, BE vẫn kiểm (409 OFFSET_RECEIPT_EXCEEDS_CREDIT /
 * PAYMENT_RECEIPT_EXCEEDS_OUTSTANDING).
 */
export function buildOffsetReceiptInputSchema(
  maxOf: (creditId: string, installmentId: string) => number | undefined,
) {
  return z
    .object({
      customerId: z.string().min(1),
      customerCreditId: z.string().min(1, O.creditRequired),
      installmentId: z.string().min(1, O.installmentRequired),
      amount: wholeAmount,
      note,
    })
    .superRefine((value, ctx) => {
      const max = maxOf(value.customerCreditId, value.installmentId);
      // BR-36 (docs 15 §4.2 bước 6c): 0 < số ≤ còn lại của khoản trừ và ≤ còn phải thu của đợt
      if (max !== undefined && /^\d+$/.test(value.amount.trim()) && Number(value.amount) > max)
        ctx.addIssue({ code: "custom", path: ["amount"], message: O.amountTooMuch });
    });
}
