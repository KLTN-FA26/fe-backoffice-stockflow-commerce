/**
 * Phương án đã khoá của đơn — BE `GET /orders/{id}/route` (HOP-DONG-API 18/12 §8.1, QUYET-DINH 18/12 bước 7).
 * `fromRoute` false: đơn không từ yêu cầu xin giá (cũ / fixture) — kho xuất vẫn chọn tay. Xưởng in null với người không có
 * `production-dispatch:READ` (Sale không bao giờ thấy xưởng). BE `non_null` → trường null vắng khỏi JSON → `.nullish()`.
 */

import { z } from "zod";

const refSchema = z.object({
  id: z.string(),
  code: z.string(),
  name: z.string(),
  address: z.string().nullish(),
});

export const orderRouteSchema = z.object({
  orderId: z.string(),
  fromRoute: z.boolean(),
  pricingRequestId: z.string().nullish(),
  requestNumber: z.string().nullish(),
  warehouse: refSchema.nullish(),
  shippingWarehouseChosen: z.boolean().default(false),
  lines: z
    .array(z.object({ orderLineId: z.string(), sku: z.string(), producer: refSchema.nullish() }))
    .default([]),
  routeNo: z.number().int().nullish(),
  lockedBy: z.object({ id: z.string(), name: z.string() }).nullish(),
  lockedAt: z.string().nullish(),
  openRouteChange: z.object({ id: z.string(), status: z.string() }).nullish(),
});

export type OrderRoute = z.infer<typeof orderRouteSchema>;
export type OrderRouteRef = z.infer<typeof refSchema>;
