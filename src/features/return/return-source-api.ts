import { api } from "@/lib/api/client";

import { returnedShipmentPageDtoSchema } from "./schemas";

import type { ReturnedShipment } from "./types";

/**
 * Lô giao làm nguồn phiếu Hàng hoàn (P7 — 03 §4.2, hợp đồng API P7 §B): lô `DELIVERY_FAILED` (mọi thùng) và lô
 * `DELIVERED_WITH_EXCEPTIONS` (chỉ thùng khách từ chối — BE lọc khi lập phiếu). BE nhận MỘT `status` → hai lần gọi, gộp,
 * bỏ trùng theo `shipmentId`. `fulfillment-shipments:READ`.
 */
export const RETURN_SOURCE_SHIPMENT_STATUSES = [
  "DELIVERY_FAILED",
  "DELIVERED_WITH_EXCEPTIONS",
] as const;

export async function listReturnedShipments(
  size: number,
  signal?: AbortSignal,
): Promise<ReturnedShipment[]> {
  const pages = await Promise.all(
    RETURN_SOURCE_SHIPMENT_STATUSES.map(async (status) => {
      const { data } = await api.get<unknown>("/fulfillment/shipments", {
        params: { status, page: 0, size },
        signal,
      });
      return returnedShipmentPageDtoSchema.parse(data).items;
    }),
  );
  const seen = new Set<string>();
  return pages.flat().filter((shipment) => {
    if (seen.has(shipment.shipmentId)) return false;
    seen.add(shipment.shipmentId);
    return true;
  });
}
