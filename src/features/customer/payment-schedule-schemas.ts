/**
 * Lịch thanh toán mặc định của khách (HOP-DONG-API-1 §C-S; BE `PaymentScheduleController`, `PaymentScheduleResponse`) —
 * mẫu cho hợp đồng mới, không đổi hợp đồng đã ký (KE-HOACH §0 Q4). Sale đề xuất (`:UPDATE`), Kế toán duyệt lịch có đợt trả
 * sau giao (`:APPROVE`); lưu của người có quyền duyệt được duyệt luôn.
 */

import { z } from "zod";

import { CONTRACT_MILESTONES } from "@/constants/orders";

/** Mốc BE có thể thêm về sau → "UNKNOWN" thay vì làm hỏng cả thẻ. */
const milestoneSchema = z.union([
  z.enum(CONTRACT_MILESTONES),
  z.string().transform(() => "UNKNOWN" as const),
]);

/** BE `PaymentScheduleResponse.Installment(int seq, String name, BigDecimal percent, milestone, int dueDays)`. */
export const paymentInstallmentDtoSchema = z.object({
  seq: z.number().int(),
  name: z.string(),
  percent: z.number(),
  milestone: milestoneSchema,
  /** `int` nguyên thuỷ ở BE: luôn có (0 khi đợt không có số ngày). */
  dueDays: z.number().int(),
});

/**
 * BE `PaymentScheduleResponse` (S-1/S-2/S-2b; `customer/internal/controller/dto/PaymentScheduleResponse.java`).
 * `configured=false` = khách chưa có lịch riêng: `installments` là lịch mặc định của BE (hiện như thường, không phải lỗi)
 * và `version` = -1, gửi lại nguyên như `expectedVersion` ở lần lưu đầu. Trường người / thời điểm / ghi chú vắng khi chưa
 * có (Jackson non_null); các cờ và `version` là kiểu nguyên thuỷ nên luôn có — bắt buộc, để BE đổi tên thì parse lỗi
 * chứ không lặng lẽ mất huy hiệu "Chờ Kế toán duyệt".
 */
export const paymentScheduleDtoSchema = z.object({
  customerId: z.string(),
  configured: z.boolean(),
  installments: z.array(paymentInstallmentDtoSchema),
  setBy: z.string().nullish(),
  setByName: z.string().nullish(),
  setAt: z.string().nullish(),
  approvedBy: z.string().nullish(),
  approvedByName: z.string().nullish(),
  approvedAt: z.string().nullish(),
  note: z.string().nullish(),
  version: z.number().int(),
  /** Có đợt trả sau giao (cần hạn mức công nợ, 18 BR-03). */
  paysAfterDelivery: z.boolean(),
  /** Có đợt sau giao mà chưa ai duyệt — chờ Kế toán duyệt (KE-HOACH §0 Q4). */
  awaitingApproval: z.boolean(),
});

/**
 * First row of the queue `GET /customers/payment-schedules?awaitingApproval=true`, as far as "Kế tiếp" needs it; the queue
 * itself is `features/payment-schedule`.
 */
export const awaitingScheduleSchema = z.object({
  customerId: z.string(),
  customerCode: z.string().nullish(),
  customerName: z.string().nullish(),
});

/** `SavePaymentScheduleRequest`: tối đa 12 đợt, ghi chú ≤ 1000 ký tự. */
export const PAYMENT_SCHEDULE_MAX_INSTALLMENTS = 12;
export const PAYMENT_SCHEDULE_NOTE_MAX = 1000;
const DUE_DAYS = /^\d{1,4}$/;
const PERCENT = /^\d{1,3}(\.\d{1,2})?$/;

/** Một đợt trên form: số dạng chữ để ô nhập giữ nguyên điều người dùng gõ. */
export const paymentInstallmentInputSchema = z.object({
  name: z.string().trim().min(1, "Nhập tên đợt"),
  percent: z
    .string()
    .trim()
    .refine((v) => PERCENT.test(v) && Number(v) > 0 && Number(v) <= 100, "Tỷ lệ từ 0,01 đến 100"),
  milestone: z.enum(CONTRACT_MILESTONES),
  dueDays: z
    .string()
    .trim()
    .refine((v) => v === "" || DUE_DAYS.test(v), "Số ngày là số nguyên không âm"),
});

/** Tổng tỷ lệ các đợt đúng 100% (18 BR-03: lịch thanh toán chia trọn giá trị hợp đồng). */
export const paymentScheduleInputSchema = z
  .object({
    installments: z
      .array(paymentInstallmentInputSchema)
      .min(1, "Cần ít nhất một đợt")
      .max(PAYMENT_SCHEDULE_MAX_INSTALLMENTS, `Tối đa ${PAYMENT_SCHEDULE_MAX_INSTALLMENTS} đợt`),
    note: z
      .string()
      .trim()
      .max(PAYMENT_SCHEDULE_NOTE_MAX, `Tối đa ${PAYMENT_SCHEDULE_NOTE_MAX} ký tự`),
  })
  .superRefine((v, ctx) => {
    if (!v.installments.every((line) => PERCENT.test(line.percent))) return;
    if (percentTotal(v.installments.map((line) => Number(line.percent))) !== 100) {
      ctx.addIssue({
        code: "custom",
        path: ["installments"],
        message: "Tổng tỷ lệ các đợt phải đúng 100%",
      });
    }
  });

/** Tổng tỷ lệ, cộng theo phần trăm nghìn để 33,33 + 33,33 + 33,34 ra đúng 100. */
export function percentTotal(percents: readonly number[]): number {
  return percents.reduce((sum, value) => sum + Math.round(value * 100), 0) / 100;
}
