/**
 * Tiến độ đơn theo đợt (BE `OrderProgressController.staff`, `sales-orders:READ` scope ALL, chỉ back-office). Quản lý kho
 * chỉ đọc đơn của kho mình: đơn khác → 404. Parse tại biên.
 */

import { api } from "@/lib/api/client";

import { orderProgressSchema } from "./order-progress-schemas";

import type { OrderProgress } from "./order-progress-schemas";

export async function getOrderProgress(
  orderId: string,
  signal?: AbortSignal,
): Promise<OrderProgress> {
  const { data } = await api.get<unknown>(
    `/fulfillment/orders/${encodeURIComponent(orderId)}/progress`,
    { signal },
  );
  return orderProgressSchema.parse(data);
}
