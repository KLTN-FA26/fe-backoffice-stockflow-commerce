import type { z } from "zod";

import type {
  buildOffsetReceiptInputSchema,
  creditRefundConversionInputSchema,
  payableChoiceInputSchema,
} from "./credit-input-schemas";
import type {
  creditSummaryDtoSchema,
  creditUseDtoSchema,
  customerCreditDtoSchema,
  customerCreditTotalsDtoSchema,
  customerPayableDtoSchema,
  orderPayablesDtoSchema,
} from "./credit-schemas";
import type {
  buildReceiptInputSchema,
  buildRefundRecordInputSchema,
  voidInputSchema,
  voidRefundInputSchema,
} from "./input-schemas";
import type {
  installmentDtoSchema,
  installmentPageDtoSchema,
  orderInstallmentsDtoSchema,
  orderRefundDtoSchema,
  receiptDtoSchema,
  receiptSummaryDtoSchema,
  receivableDtoSchema,
  receivableTotalsSchema,
  refundRecordDtoSchema,
} from "./schemas";

export type Installment = z.infer<typeof installmentDtoSchema>;
export type InstallmentPage = z.infer<typeof installmentPageDtoSchema>;
export type OrderInstallments = z.infer<typeof orderInstallmentsDtoSchema>;
export type PaymentReceipt = z.infer<typeof receiptDtoSchema>;
export type ReceiptSummary = z.infer<typeof receiptSummaryDtoSchema>;
export type OrderRefund = z.infer<typeof orderRefundDtoSchema>;
export type RefundRecord = z.infer<typeof refundRecordDtoSchema>;
export type Receivable = z.infer<typeof receivableDtoSchema>;
export type ReceivableTotals = z.infer<typeof receivableTotalsSchema>;

export type ReceiptInputSchema = ReturnType<typeof buildReceiptInputSchema>;
export type ReceiptFormValues = z.input<ReceiptInputSchema>;
export type ReceiptInput = z.output<ReceiptInputSchema>;
export type VoidFormValues = z.input<typeof voidInputSchema>;
export type VoidInput = z.output<typeof voidInputSchema>;
export type RefundRecordInputSchema = ReturnType<typeof buildRefundRecordInputSchema>;
export type RefundRecordFormValues = z.input<RefundRecordInputSchema>;
export type RefundRecordInput = z.output<RefundRecordInputSchema>;
export type VoidRefundInput = z.output<typeof voidRefundInputSchema>;

/* ── Phần 8: số phải trả khách, khoản trừ, phiếu thu đối trừ ─────────── */

export type CustomerPayable = z.infer<typeof customerPayableDtoSchema>;
export type OrderPayables = z.infer<typeof orderPayablesDtoSchema>;
export type CreditSummary = z.infer<typeof creditSummaryDtoSchema>;
export type CustomerCredit = z.infer<typeof customerCreditDtoSchema>;
export type CreditUse = z.infer<typeof creditUseDtoSchema>;
export type CustomerCreditTotals = z.infer<typeof customerCreditTotalsDtoSchema>;
export type PayableChoiceFormValues = z.input<typeof payableChoiceInputSchema>;
export type PayableChoiceInput = z.output<typeof payableChoiceInputSchema>;
export type CreditRefundConversionInput = z.output<typeof creditRefundConversionInputSchema>;
export type OffsetReceiptInputSchema = ReturnType<typeof buildOffsetReceiptInputSchema>;
export type OffsetReceiptFormValues = z.input<OffsetReceiptInputSchema>;
export type OffsetReceiptInput = z.output<OffsetReceiptInputSchema>;
