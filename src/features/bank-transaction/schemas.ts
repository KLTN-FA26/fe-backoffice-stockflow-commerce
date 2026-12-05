/**
 * Giao dịch ngân hàng SePay — DTO BE `BankTransactionResponse` (PR #490) + Input gán vào đợt / bỏ qua. Đợt thanh toán
 * để gán: tập con `InstallmentResponse` của `GET /installments` (chỉ những trường form cần).
 */

import { z } from "zod";

import {
  BANK_TRANSACTION_API_STATUSES,
  BANK_TRANSACTION_DIRECTIONS,
  BANK_TRANSACTION_LIMITS,
} from "@/constants/bank-transaction";

import { bePageSchema } from "@/lib/api/page-schema";

/** K2 (BE `BankEvidence.Match`): một đợt giao dịch đã ghi vào — đợt, hợp đồng, đơn, khách. */
export const bankMatchSchema = z.object({
  installmentId: z.string(),
  installmentSeq: z.number().int(),
  installmentName: z.string().nullish(),
  contractNumber: z.string().nullish(),
  orderId: z.string(),
  orderNumber: z.string().nullish(),
  customerId: z.string().nullish(),
});

/** K2 (BE `BankEvidence.Summary`): số giao dịch + tổng tiền khớp bộ lọc. */
export const bankSummarySchema = z.object({
  count: z.number().int(),
  totalAmount: z.number(),
  currency: z.string(),
});

export const bankTransactionDtoSchema = z.object({
  id: z.string(),
  /** `IN` = tiền vào, `OUT` = tiền ra (Sổ dòng tiền 05/12); BE cũ không gửi → tiền vào. */
  direction: z.enum(BANK_TRANSACTION_DIRECTIONS).default("IN"),
  provider: z.string(),
  /** `WEBHOOK` | `CATCH_UP`. */
  source: z.string(),
  providerTransactionId: z.string().nullish(),
  accountNumber: z.string().nullish(),
  amount: z.number(),
  currency: z.string().default("VND"),
  content: z.string().nullish(),
  bankReference: z.string().nullish(),
  paymentCode: z.string().nullish(),
  transactionAt: z.string().nullish(),
  receivedAt: z.string(),
  status: z.union([
    z.enum(BANK_TRANSACTION_API_STATUSES),
    z.string().transform((): "UNKNOWN" => "UNKNOWN"),
  ]),
  /** Chỉ khi NEEDS_REVIEW — FE dịch (`BANK_TRANSACTION_REVIEW_REASONS`). */
  reviewReason: z.string().nullish(),
  /** Chi tiết tiếng Anh của hệ thống (nhật ký BE) — KHÔNG hiện trên UI; màn chỉ hiện câu dịch từ `reviewReason`. */
  reviewNote: z.string().nullish(),
  customerId: z.string().nullish(),
  customerCode: z.string().nullish(),
  customerName: z.string().nullish(),
  installmentId: z.string().nullish(),
  receiptReference: z.string().nullish(),
  /** K2: các đợt giao dịch đã ghi vào (một phiếu thu có thể chia nhiều đợt); BE cũ không gửi → rỗng. */
  matchedInstallments: z
    .array(bankMatchSchema)
    .nullish()
    .transform((matches) => matches ?? []),
  /** Số phiếu thu (BE: `reference` của phiếu) — khác mã tham chiếu ngân hàng. */
  receiptNumber: z.string().nullish(),
  /** Có đúng một đợt khớp thì BE kèm sẵn đợt / hợp đồng / đơn đó; nhiều đợt → null, đọc `matchedInstallments`. */
  installmentSeq: z.number().int().nullish(),
  installmentName: z.string().nullish(),
  contractNumber: z.string().nullish(),
  orderId: z.string().nullish(),
  orderNumber: z.string().nullish(),
  receiptId: z.string().nullish(),
  /** Tiền ra đã khớp một ghi nhận hoàn tiền (APPLIED). */
  refundRecordId: z.string().nullish(),
  /** Số dư tài khoản sau giao dịch theo SePay; `null` khi SePay không gửi. */
  balanceAfter: z.number().nullish(),
  /** `true` = hệ thống tự lập phiếu thu. */
  automatic: z.boolean().default(false),
  decidedAt: z.string().nullish(),
  reviewedBy: z.string().nullish(),
  reviewedByName: z.string().nullish(),
  reviewedAt: z.string().nullish(),
  ignoreReason: z.string().nullish(),
  /** Tên ngân hàng trong dữ liệu SePay gửi về (BE thêm 05/12, màn tài chính); vắng ở BE cũ. */
  gateway: z.string().nullish(),
  /** JSON gốc SePay gửi về, đúng như nhận (chuỗi) — chỉ ở chi tiết; vắng ở BE cũ. */
  raw: z.string().nullish(),
});

export const bankTransactionPageDtoSchema = bePageSchema(bankTransactionDtoSchema);

export const payableInstallmentSchema = z.object({
  installmentId: z.string(),
  contractNumber: z.string(),
  orderNumber: z.string(),
  customerId: z.string(),
  /** BE-15: tên / mã khách của đợt — gợi ý đợt khớp số tiền khi giao dịch không nhận ra khách. */
  customerName: z.string().nullish(),
  customerCode: z.string().nullish(),
  seq: z.number().int(),
  name: z.string(),
  outstanding: z.number(),
  currency: z.string(),
  dueDate: z.string().nullish(),
  status: z.string(),
});
export const payableInstallmentPageSchema = bePageSchema(payableInstallmentSchema);

/** Gán vào đợt: ≥ 1 dòng, mỗi dòng > 0; tổng ≤ số tiền giao dịch (BE BANK_TRANSACTION_OVER_ASSIGNED). */
export function assignInputFor(transactionAmount: number) {
  return z
    .object({
      customerId: z.string().min(1, "Chọn khách hàng"),
      lines: z
        .array(
          z.object({
            installmentId: z.string().min(1),
            amount: z.coerce.number({ message: "Nhập số tiền" }).int().positive("Lớn hơn 0"),
          }),
        )
        .min(1, "Chọn ít nhất một đợt")
        .max(BANK_TRANSACTION_LIMITS.linesMax),
      note: z.string().trim().max(BANK_TRANSACTION_LIMITS.noteMax, "Tối đa 500 ký tự").optional(),
    })
    .refine((v) => v.lines.reduce((sum, line) => sum + line.amount, 0) <= transactionAmount, {
      path: ["lines"],
      message: "Tổng tiền gán lớn hơn số tiền của giao dịch",
    });
}
