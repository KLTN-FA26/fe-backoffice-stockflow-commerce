/**
 * Tiến độ đơn theo đợt giao — DTO BE `OrderProgressService.Progress` (`GET /fulfillment/orders/{orderId}/progress`, kế
 * hoạch báo giá 8.2). Jackson `non_null`: trường null bị bỏ → `.nullish()`. Vai trò người giữ, lý do vướng và trạng thái
 * đợt là chuỗi: mã lạ hiện nhãn dự phòng.
 */

import { z } from "zod";

import { ORDER_PROGRESS_STEPS, PROGRESS_STEP_STATES } from "@/constants/quote-costing";

/** BE `HolderView`: vai trò, kèm tên khi một người được nêu (người lấy hàng, người kiểm thùng, tài xế). */
export const orderProgressHolderSchema = z.object({
  role: z.string(),
  userName: z.string().nullish(),
});

/** BE `StepView`. */
export const orderProgressStepSchema = z.object({
  key: z.enum(ORDER_PROGRESS_STEPS),
  state: z.enum(PROGRESS_STEP_STATES),
  /** DONE: lúc xong (vắng khi thiếu dữ kiện); CURRENT: chờ từ lúc nào, khi biết. Instant. */
  at: z.string().nullish(),
  /** Ngày dự kiến (LocalDate). */
  expectedAt: z.string().nullish(),
  /** Chỉ ở bước CURRENT. */
  holder: orderProgressHolderSchema.nullish(),
  /** Nhiều nhất một mỗi đợt, ở bước nó chặn. */
  stuckReason: z.string().nullish(),
});

/** BE `BatchView`: `batchId` vắng và `seq` 0 = cả đơn (đơn không có đợt giao). */
export const orderProgressBatchSchema = z.object({
  batchId: z.string().nullish(),
  seq: z.number().int(),
  windowStart: z.string().nullish(),
  windowEnd: z.string().nullish(),
  /** AWAITING_STOCK | READY | IN_DELIVERY | DELIVERED | CLOSED sau khi ký; vắng trước đó và với cả đơn. */
  state: z.string().nullish(),
  late: z.boolean(),
  steps: z.array(orderProgressStepSchema),
});

/** BE `OrderProgressService.Progress`. */
export const orderProgressSchema = z.object({
  orderId: z.string(),
  orderNumber: z.string().nullish(),
  orderStatus: z.string().nullish(),
  batches: z.array(orderProgressBatchSchema),
});

export type OrderProgress = z.infer<typeof orderProgressSchema>;
export type OrderProgressBatch = z.infer<typeof orderProgressBatchSchema>;
export type OrderProgressStep = z.infer<typeof orderProgressStepSchema>;
