/**
 * The lists behind "Cần xử lý hôm nay" of the accountant's home. Each belongs to another module and is read here for the
 * few fields one line needs; the overdue installments come from the finance report (`finance-schemas.ts`). Jackson leaves
 * nulls out, so optional fields are `.nullish()`.
 */

import { z } from "zod";

import { bePageSchema } from "@/lib/api/page-schema";

const money = z.number();
/** The customer a row is about, by name when the BE knows one (a bank transfer often has none yet). */
const customer = {
  customerId: z.string().nullish(),
  customerName: z.string().nullish(),
};

/** `GET /bank-transactions`: money received that no installment was found for. */
export const urgentBankTransactionDto = z.object({
  id: z.string(),
  ...customer,
  amount: money,
  currency: z.string().default("VND"),
  content: z.string().nullish(),
  gateway: z.string().nullish(),
  transactionAt: z.string().nullish(),
  receivedAt: z.string(),
});
export const urgentBankTransactionsDto = bePageSchema(urgentBankTransactionDto);

/** `GET /einvoices?status=REJECTED`: e-invoices refused, with the day the law wants them issued by. */
export const urgentEInvoiceDto = z.object({
  id: z.string(),
  code: z.string(),
  customerId: z.string(),
  buyerName: z.string().nullish(),
  invoiceNumber: z.number().int().nullish(),
  grandTotal: money,
  rejectionCode: z.string().nullish(),
  issueDueAt: z.string().nullish(),
  overdue: z.boolean().nullish(),
});
export const urgentEInvoicesDto = bePageSchema(urgentEInvoiceDto);

/** `GET /customers/payment-schedules?awaitingApproval=true`: a customer's schedule Sales proposed. */
export const urgentScheduleDto = z.object({
  customerId: z.string(),
  customerName: z.string().nullish(),
  schedule: z.object({
    setAt: z.string().nullish(),
    installments: z.array(
      z.object({ milestone: z.string(), percent: z.number(), dueDays: z.number().int() }),
    ),
  }),
});
export const urgentSchedulesDto = bePageSchema(urgentScheduleDto);

/** `GET /credit-requests?status=PENDING_APPROVAL`: a credit limit asked for and not decided. */
export const urgentCreditRequestDto = z.object({
  id: z.string(),
  customerId: z.string(),
  customerName: z.string().nullish(),
  requestedLimit: money,
  requestedTermDays: z.number().int(),
  currency: z.string().default("VND"),
  submittedAt: z.string(),
  /** When Sales gave their opinion, which is when the request came to accounting. */
  recommendedAt: z.string().nullish(),
});
export const urgentCreditRequestsDto = bePageSchema(urgentCreditRequestDto);
