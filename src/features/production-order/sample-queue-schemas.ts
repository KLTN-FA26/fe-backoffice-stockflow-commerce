/**
 * "Việc mẫu in" của Điều phối sản xuất (D137) — BE `ProductionSampleQueueController`: Đơn sản xuất cần mở vòng 1, có
 * vòng đang chờ khách, hoặc có SKU khách gửi trả in lại; xếp theo ngày cần hàng của đợt giao.
 */

import { z } from "zod";

import { SAMPLE_QUEUE_STATES, SAMPLE_ROUND_RESULTS } from "@/constants";

import { bePageSchema } from "@/lib/api/page-schema";

import { lenientEnum } from "./sample-schemas";
import { productionOrderStatusSchema } from "./schemas";

/** BE `SampleQueueSku`: SKU của vòng gần nhất và câu trả lời (vắng = còn chờ khách). */
export const sampleQueueSkuDto = z.object({
  productionOrderLineId: z.string(),
  sku: z.string(),
  hasMedia: z.boolean().optional(),
  name: z.string().nullish(),
  answer: lenientEnum(SAMPLE_ROUND_RESULTS).nullish(),
});

/** BE `SampleQueueItem`. Đơn vị sản xuất vắng với người không có `production-dispatch:READ`. */
export const sampleQueueItemDto = z.object({
  productionOrderId: z.string(),
  code: z.string(),
  status: productionOrderStatusSchema,
  state: lenientEnum(SAMPLE_QUEUE_STATES),
  salesOrderId: z.string(),
  orderNumber: z.string().nullish(),
  customerId: z.string().nullish(),
  customerName: z.string().nullish(),
  producerId: z.string().nullish(),
  producerName: z.string().nullish(),
  receivingWarehouseId: z.string().nullish(),
  needByDate: z.string(),
  /** Vòng gần nhất; vắng khi chưa có vòng (NEEDS_ROUND). */
  roundId: z.string().nullish(),
  roundNo: z.number().int().nullish(),
  waitingSince: z.string().nullish(),
  /** Số ngày tròn kể từ `waitingSince`, giờ Việt Nam (BE tính). */
  daysWaiting: z.number().int().default(0),
  skuCount: z.number().int(),
  skus: z.array(sampleQueueSkuDto).default([]),
});

export const sampleQueuePageDto = bePageSchema(sampleQueueItemDto);

export type SampleQueueItem = z.infer<typeof sampleQueueItemDto>;
