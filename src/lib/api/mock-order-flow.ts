/**
 * Mock luồng đơn sau hợp đồng (soát luồng 03/12, BE-API L1/L2/L5/L7): một dạng chung cho đơn mock-data và đơn WF-02 (báo
 * giá → hợp đồng, đặt theo thùng) — dòng theo thùng, các đợt giao, kho Sale đã chọn và số thùng đã giữ — để kho xuất,
 * `releaseReadiness`, đợt thiếu hàng (Điều phối) và đợt chờ xuất kho (Quản lý kho) cùng một nguồn với route release mock.
 * Logic THUẦN + một bảng nhỏ "đơn WF-02 đã release". Chỉ dùng khi USE_MOCK=true.
 *
 * ASSUMPTION (mock-only): mock chỉ release đợt 1 (một lần); đợt của đơn mock-data suy từ đơn (`batchesOf`), đợt của đơn
 * WF-02 lấy từ lịch giao của hợp đồng còn hiệu lực. Thùng đã giữ của một dòng chia cho các đợt theo thứ tự đợt.
 */

import { findWf02Order, wf02Orders } from "./mock-contract-orders";
import { liveContractOf } from "./mock-contract-store";
import { batchesOf, mockBatchIdAt, windowInForce } from "./mock-order-delivery-schedule";
import { chosenShippingOf, shippingLinesOf } from "./mock-order-shipping-warehouse";
import { wf02MockCustomer } from "./mock-quote-seed";
import { holdOf } from "./mock-routes-orders-store";

import type { Order } from "@/lib/mock-data";
import type { Wf02Order } from "./mock-contract-orders";
import type { MockShippingLine } from "./mock-order-shipping-warehouse";
import type { BeOrderStatus } from "./mock-routes-orders-store";

export interface MockFlowBatch {
  batchId: string;
  seq: number;
  windowStart: string | null;
  windowEnd: string | null;
  lines: { lineId: string; cartons: number }[];
}

export interface MockFlowOrder {
  orderId: string;
  orderNumber: string;
  customerId: string | null;
  customerName: string | null;
  status: BeOrderStatus;
  holdReason?: string | null;
  lines: MockShippingLine[];
  batches: MockFlowBatch[];
  /** Số đợt đầu đã release (mock: 0 hoặc 1). */
  released: number;
}

const RELEASED: readonly BeOrderStatus[] = [
  "READY_TO_FULFILL",
  "PICKING",
  "PACKED",
  "PARTIALLY_FULFILLED",
  "SHIPPED",
  "DELIVERY_FAILED",
  "DELIVERED",
  "RETURN_REQUESTED",
  "RETURNED",
  "REFUNDED",
  "PARTIALLY_REFUNDED",
  "COMPLETED",
  "CLOSED",
];

/** Đơn mock-data (`status` = trạng thái BE hiện tại, `backendStatus`). */
export function flowOfMockOrder(order: Order, status: BeOrderStatus): MockFlowOrder {
  const lines = shippingLinesOf(order);
  const cartonsOf = new Map(lines.map((line) => [line.lineId, line.cartons]));
  return {
    orderId: order.orderId,
    orderNumber: order.orderNumber,
    customerId: order.customerId ?? null,
    customerName: order.recipientName ?? null,
    status,
    holdReason: status === "ON_HOLD" ? (holdOf(order)?.reason ?? "OTHER") : null,
    lines,
    batches: batchesOf(order).map((batch) => {
      const window = windowInForce(order.orderId, batch);
      return {
        batchId: batch.batchId,
        seq: batch.seq,
        windowStart: window.start,
        windowEnd: window.end,
        lines: batch.lineIds.map((lineId) => ({ lineId, cartons: cartonsOf.get(lineId) ?? 0 })),
      };
    }),
    released: RELEASED.includes(status) ? 1 : 0,
  };
}

/** Đơn WF-02: đợt giao theo lịch của hợp đồng còn hiệu lực (chưa có hợp đồng → một đợt gồm mọi dòng). */
export function flowOfWf02(order: Wf02Order): MockFlowOrder {
  const lines = order.lines.map((line) => ({
    lineId: line.lineId,
    sku: line.sku,
    cartons: line.cartons,
  }));
  const schedule = liveContractOf(order.orderId)?.schedule ?? [];
  const batches: MockFlowBatch[] =
    schedule.length > 0
      ? schedule.map((batch) => ({
          batchId: mockBatchIdAt(order.orderId, batch.seq),
          seq: batch.seq,
          windowStart: batch.windowStart,
          windowEnd: batch.windowEnd,
          lines: batch.lines.map((line) => ({ lineId: line.orderLineId, cartons: line.cartons })),
        }))
      : [
          {
            batchId: mockBatchIdAt(order.orderId, 1),
            seq: 1,
            windowStart: null,
            windowEnd: null,
            lines: lines.map((line) => ({ lineId: line.lineId, cartons: line.cartons })),
          },
        ];
  return {
    orderId: order.orderId,
    orderNumber: order.orderNumber,
    customerId: order.customerId,
    customerName: wf02MockCustomer(order.customerId)?.fullName ?? null,
    status: order.status,
    holdReason: order.holdReason,
    lines,
    batches,
    released: order.status === "READY_TO_FULFILL" ? 1 : 0,
  };
}

/** Đơn theo id: mock-data trước (`backendStatus` do nơi gọi truyền), rồi đơn WF-02. */
export async function findFlowOrder(
  id: string,
  statusOf: (order: Order) => BeOrderStatus,
): Promise<MockFlowOrder | undefined> {
  const { orders } = await import("@/lib/mock-data");
  const order = orders.find((o) => o.orderId === id);
  if (order) return flowOfMockOrder(order, statusOf(order));
  const wf02 = findWf02Order(id);
  return wf02 ? flowOfWf02(wf02) : undefined;
}

/** Mọi đơn của phiên (mock-data + WF-02) — cho hai hàng việc của soát luồng. */
export async function allFlowOrders(
  statusOf: (order: Order) => BeOrderStatus,
): Promise<MockFlowOrder[]> {
  const { orders } = await import("@/lib/mock-data");
  return [
    ...orders.map((order) => flowOfMockOrder(order, statusOf(order))),
    ...wf02Orders().map(flowOfWf02),
  ];
}

/** Thùng đã giữ của từng đợt: thùng giữ của dòng chia cho các đợt theo thứ tự đợt. */
export function heldByBatch(order: MockFlowOrder): Map<number, number> {
  const remaining = new Map(chosenShippingOf(order.orderId)?.held ?? []);
  const result = new Map<number, number>();
  for (const batch of [...order.batches].sort((a, b) => a.seq - b.seq)) {
    let held = 0;
    for (const line of batch.lines) {
      const take = Math.min(line.cartons, remaining.get(line.lineId) ?? 0);
      remaining.set(line.lineId, (remaining.get(line.lineId) ?? 0) - take);
      held += take;
    }
    result.set(batch.seq, held);
  }
  return result;
}

/** Thùng đã giữ của một dòng trong một đợt (cột "Đã giữ" của lịch giao). */
export function heldOfBatchLine(order: MockFlowOrder, seq: number, lineId: string): number {
  const remaining = new Map(chosenShippingOf(order.orderId)?.held ?? []);
  for (const batch of [...order.batches].sort((a, b) => a.seq - b.seq))
    for (const line of batch.lines) {
      const take = Math.min(line.cartons, remaining.get(line.lineId) ?? 0);
      remaining.set(line.lineId, (remaining.get(line.lineId) ?? 0) - take);
      if (batch.seq === seq && line.lineId === lineId) return take;
    }
  return 0;
}

export const batchNeed = (batch: MockFlowBatch) =>
  batch.lines.reduce((sum, line) => sum + line.cartons, 0);

export interface MockReleaseReadiness {
  releasable: boolean;
  reason: string | null;
  kind: "BATCH" | null;
  deliveryBatchId: string | null;
  batchSeq: number | null;
  neededCartons: number | null;
  heldCartons: number | null;
}

const NOT_CONFIRMED: readonly BeOrderStatus[] = ["DRAFT", "PENDING_CONTRACT", "PENDING_PAYMENT"];

const refused = (reason: string): MockReleaseReadiness => ({
  releasable: false,
  reason,
  kind: null,
  deliveryBatchId: null,
  batchSeq: null,
  neededCartons: null,
  heldCartons: null,
});

/** BE `OrderReleases#readiness` — cùng điều kiện route release mock kiểm. */
export function mockReleaseReadiness(order: MockFlowOrder): MockReleaseReadiness {
  if (NOT_CONFIRMED.includes(order.status)) return refused("ORDER_NOT_CONFIRMED");
  if (order.status === "ON_HOLD") return refused("ORDER_ON_HOLD");
  if (order.status === "PARTIALLY_FULFILLED")
    return refused(
      order.batches.length > 1 ? "DELIVERY_BATCH_NOT_NEXT" : "DELIVERY_BATCH_ALL_RELEASED",
    );
  if (order.status !== "CONFIRMED" && order.status !== "AWAITING_STOCK")
    return refused("ORDER_STATUS_NOT_RELEASABLE");
  const next = [...order.batches].sort((a, b) => a.seq - b.seq)[order.released];
  if (!next) return refused("DELIVERY_BATCH_ALL_RELEASED");
  const chosen = chosenShippingOf(order.orderId) !== undefined;
  const needed = batchNeed(next);
  const held = heldByBatch(order).get(next.seq) ?? 0;
  const releasable = chosen && held >= needed;
  return {
    releasable,
    reason: releasable ? null : chosen ? "ORDER_STOCK_NOT_HELD" : "NO_SHIPPING_WAREHOUSE",
    kind: "BATCH",
    deliveryBatchId: next.batchId,
    batchSeq: next.seq,
    neededCartons: needed,
    heldCartons: held,
  };
}

/**
 * Đợt thiếu hàng chưa có đơn sản xuất phủ (BE `ShortDeliveryBatch`, L5): đơn Đã xác nhận (đơn sản xuất đã gửi → Đang chờ
 * hàng), đợt chưa release còn thiếu thùng. Mock không theo dõi đơn sản xuất của đơn.
 */
export function mockShortBatches(order: MockFlowOrder) {
  // Như BE `FOLLOWED`: đơn tạm giữ SAU khi xác nhận vẫn được theo dõi; tạm giữ CREDIT lúc ký (chưa xác nhận) thì không.
  const followedHold = order.status === "ON_HOLD" && order.holdReason !== "CREDIT";
  if (order.status !== "CONFIRMED" && !followedHold) return [];
  const held = heldByBatch(order);
  const chosen = chosenShippingOf(order.orderId);
  return order.batches
    .filter((batch) => batch.seq > order.released)
    .map((batch) => ({ batch, short: batchNeed(batch) - (held.get(batch.seq) ?? 0) }))
    .filter(({ short }) => short > 0)
    .map(({ batch, short }) => ({
      salesOrderId: order.orderId,
      orderNumber: order.orderNumber,
      customerId: order.customerId,
      shippingWarehouseId: chosen?.warehouseId ?? null,
      holdReason: order.status === "ON_HOLD" ? (order.holdReason ?? "OTHER") : null,
      deliveryBatchId: batch.batchId,
      seq: batch.seq,
      windowStart: batch.windowStart,
      windowEnd: batch.windowEnd,
      shortCartons: short,
      lines: batch.lines.map((line) => ({
        orderLineId: line.lineId,
        sku: order.lines.find((l) => l.lineId === line.lineId)?.sku ?? "",
        cartons: line.cartons,
      })),
      alerts: [],
      awaitingShippingWarehouse: !chosen,
    }));
}

/**
 * Đơn WF-02 đọc như chi tiết đơn của nhân viên (BE-API L1/L2/L5): kho Sale đã chọn, kho đã release, `releaseReadiness`, và
 * `designSnapshotId` trên mọi dòng — dòng nào cũng là SKU riêng của khách in theo thiết kế đã duyệt (BE điền lại link
 * SKU → bản thiết kế). ASSUMPTION (mock-only): id bản thiết kế suy từ mã SKU.
 */
export async function withFlow<T extends { lines: readonly { sku: string }[] }>(
  response: T,
  flow: MockFlowOrder,
) {
  const { warehouses } = await import("@/lib/mock-data");
  const chosenId = chosenShippingOf(flow.orderId)?.warehouseId;
  const warehouse = warehouses.find((w) => w.warehouseId === chosenId);
  const site = {
    id: warehouse?.warehouseId ?? null,
    code: warehouse?.code ?? null,
    name: warehouse?.name ?? null,
  };
  return {
    ...response,
    lines: response.lines.map((line) => ({ ...line, designSnapshotId: `SNAP-${line.sku}` })),
    shippingWarehouseId: site.id,
    shippingWarehouseCode: site.code,
    shippingWarehouseName: site.name,
    ...(flow.released > 0
      ? { warehouseId: site.id, warehouseCode: site.code, warehouseName: site.name }
      : {}),
    releaseReadiness: mockReleaseReadiness(flow),
  };
}
