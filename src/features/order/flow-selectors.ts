/**
 * Soát luồng 03/12 — hàm thuần đọc kho xuất và hàng đã giữ của đơn cho đầu trang và bảng dòng hàng.
 */

import type { DeliveryBatch, DeliverySchedule } from "./delivery-batch-api";
import type { Order } from "./types";

export interface ShippingWarehouseRef {
  id: string | null;
  code: string | null;
  name: string | null;
}

/**
 * Kho xuất ở đầu trang (L1): kho Sale đã chọn (`shippingWarehouse*`, BE-API L1). BE cũ chưa trả trường đó thì lấy kho đã
 * release (`warehouse*`) — không bao giờ ghi "Chưa chọn" khi đơn đã có kho.
 */
export function shippingWarehouseOf(
  order: Pick<
    Order,
    | "shippingWarehouseId"
    | "shippingWarehouseCode"
    | "shippingWarehouseName"
    | "warehouseId"
    | "warehouseCode"
    | "warehouseName"
  >,
): ShippingWarehouseRef {
  if (order.shippingWarehouseId)
    return {
      id: order.shippingWarehouseId,
      code: order.shippingWarehouseCode ?? null,
      name: order.shippingWarehouseName ?? null,
    };
  return { id: order.warehouseId, code: order.warehouseCode, name: order.warehouseName };
}

export interface LineHeld {
  held: number;
  cartons: number;
}

/**
 * Thùng đã giữ / cần của từng dòng, cộng qua các đợt giao (L9: thay nhãn "Hàng sẵn" bằng tình trạng giữ hàng — BE-API L5,
 * `delivery-batches` → `lines[].heldCartons`). Dòng không có trong lịch giao thì vắng (không hiện 0 bịa).
 */
export function heldByLine(schedule: Pick<DeliverySchedule, "batches"> | undefined) {
  const result = new Map<string, LineHeld>();
  for (const batch of schedule?.batches ?? [])
    for (const line of batch.lines) {
      const sum = result.get(line.orderLineId) ?? { held: 0, cartons: 0 };
      result.set(line.orderLineId, {
        held: sum.held + line.heldCartons,
        cartons: sum.cartons + line.cartons,
      });
    }
  return result;
}

/** Đợt giao tới: đợt sớm nhất chưa giao xong và chưa đóng (docs 17 §5.5); null khi mọi đợt đã xong. */
export function nextDeliveryBatch(batches: readonly DeliveryBatch[]): DeliveryBatch | null {
  const open = batches.filter(({ state }) => state !== "DELIVERED" && state !== "CLOSED");
  return open.reduce<DeliveryBatch | null>(
    (first, batch) => (first === null || batch.seq < first.seq ? batch : first),
    null,
  );
}
