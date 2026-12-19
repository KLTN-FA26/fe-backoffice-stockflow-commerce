/**
 * Phương án đã khoá của đơn bán (`GET /orders/{id}/route`, `sales-orders:READ`, HOP-DONG-API 18/12 §8.1) — chỉ phần màn
 * Đơn sản xuất cần: đơn có theo phương án không và xưởng in của từng dòng. Đơn theo phương án lập theo xưởng đã khoá
 * (§8.3), không chọn tay. Xưởng null với người không có `production-dispatch:READ`.
 */

import { z } from "zod";

import { api } from "@/lib/api/client";

const producerDto = z.object({ id: z.string(), code: z.string(), name: z.string() });

export const salesOrderRouteDto = z.object({
  fromRoute: z.boolean(),
  lines: z
    .array(z.object({ orderLineId: z.string(), sku: z.string(), producer: producerDto.nullish() }))
    .default([]),
});

export type SalesOrderRoute = z.infer<typeof salesOrderRouteDto>;
export type RouteProducer = z.infer<typeof producerDto>;

export async function getSalesOrderRoute(
  salesOrderId: string,
  signal?: AbortSignal,
): Promise<SalesOrderRoute> {
  const { data } = await api.get<unknown>(`/orders/${encodeURIComponent(salesOrderId)}/route`, {
    signal,
  });
  return salesOrderRouteDto.parse(data);
}

/**
 * Xưởng in theo phương án của các dòng còn thiếu trong đợt, mỗi xưởng một lần kèm số dòng — mỗi xưởng một đơn sản xuất
 * (§8.3). Dòng chưa biết xưởng (không có quyền xem) không tính.
 */
export function routeProducersOf(
  route: SalesOrderRoute,
  orderLineIds: readonly string[],
): { producer: RouteProducer; lines: number }[] {
  const wanted = new Set(orderLineIds);
  const byId = new Map<string, { producer: RouteProducer; lines: number }>();
  for (const line of route.lines) {
    if (!line.producer || !wanted.has(line.orderLineId)) continue;
    const entry = byId.get(line.producer.id);
    if (entry) entry.lines += 1;
    else byId.set(line.producer.id, { producer: line.producer, lines: 1 });
  }
  return [...byId.values()];
}
