/**
 * Hàng chờ lịch thanh toán mặc định (HOP-DONG-API-1 §C-S S-3, BE `PaymentScheduleQueueRow`). Chỉ giữ phần lịch màn hàng
 * chờ dùng; lịch đầy đủ và việc duyệt nằm ở tab "Lịch thanh toán" của hồ sơ khách.
 */

import { z } from "zod";

import { bePageSchema } from "@/lib/api/page-schema";

const installmentSchema = z.object({
  seq: z.number().int(),
  name: z.string(),
  percent: z.number(),
  /** Chuỗi mở: màn này chỉ cộng phần `AFTER_DELIVERY`. */
  milestone: z.string(),
  dueDays: z.number().int().nullish(),
});

export const queueScheduleSchema = z.object({
  customerId: z.string(),
  configured: z.boolean(),
  installments: z.array(installmentSchema),
  setByName: z.string().nullish(),
  setAt: z.string().nullish(),
  approvedByName: z.string().nullish(),
  approvedAt: z.string().nullish(),
  version: z.number(),
  awaitingApproval: z.boolean().catch(false),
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
