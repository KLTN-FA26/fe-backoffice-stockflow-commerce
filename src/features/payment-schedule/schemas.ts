/**
 * Hàng chờ lịch thanh toán mặc định (HOP-DONG-API-1 §C-S S-3, BE `customer/internal/controller/dto/
 * PaymentScheduleQueueRow.java` + `PaymentScheduleResponse`). Chỉ giữ phần lịch màn hàng chờ dùng; lịch đầy đủ và việc
 * duyệt nằm ở tab "Lịch thanh toán" của hồ sơ khách. Trường kiểu nguyên thuỷ ở BE (cờ, `version`, `dueDays`) bắt buộc;
 * nhãn (mã / tên khách, Sale đang phụ trách — vắng khi khách chưa có ai) và người / thời điểm là `.nullish()`.
 */

import { z } from "zod";

import { bePageSchema } from "@/lib/api/page-schema";

const installmentSchema = z.object({
  seq: z.number().int(),
  name: z.string(),
  percent: z.number(),
  /** Chuỗi mở: màn này chỉ cộng phần `AFTER_DELIVERY`. */
  milestone: z.string(),
  dueDays: z.number().int(),
});

export const queueScheduleSchema = z.object({
  customerId: z.string(),
  configured: z.boolean(),
  installments: z.array(installmentSchema),
  setByName: z.string().nullish(),
  setAt: z.string().nullish(),
  approvedByName: z.string().nullish(),
  approvedAt: z.string().nullish(),
  version: z.number().int(),
  paysAfterDelivery: z.boolean(),
  awaitingApproval: z.boolean(),
});

export const paymentScheduleQueueRowSchema = z.object({
  customerId: z.string(),
  customerCode: z.string().nullish(),
  customerName: z.string().nullish(),
  salesOwnerId: z.string().nullish(),
  salesOwnerName: z.string().nullish(),
  schedule: queueScheduleSchema,
});

export const paymentScheduleQueuePageSchema = bePageSchema(paymentScheduleQueueRowSchema);
