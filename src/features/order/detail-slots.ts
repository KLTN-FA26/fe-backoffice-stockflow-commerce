/**
 * Order: các khe chỗ ghép cắm vào trang chi tiết đơn (`components/backoffice/OrderDetailWithLoadEstimate`), và dữ kiện của
 * đơn đưa cho hai khe tiền / trả hàng. Feature không import chéo nhau (feature-architecture.md) nên màn đơn chỉ biết khe.
 */

import type { OrderAssistantSlot } from "./assistant-slot";
import type { OrderEstimateSlot } from "./estimate-slot";
import type { OrderBatchFlowSlot, OrderFlowSlot } from "./flow-slot";
import type { OrderReturnsSlot, OrderReturnsSlotProps } from "./returns-slot";
import type { SalesContract } from "./sales-contract-schemas";
import type { OrderSettlementSlot, OrderSettlementSlotProps } from "./settlement-slot";
import type { Order } from "./types";

export interface OrderDetailSlots {
  /** Khe "Ước tính xếp xe" (xem `estimate-slot.ts`). */
  estimateSlot?: OrderEstimateSlot;
  /** Khe "Thanh toán, hoá đơn & hoàn tất" (WF-05 BO-10, xem `settlement-slot.ts`). */
  settlementSlot?: OrderSettlementSlot;
  /** Khe "Trả hàng" (WF-05 BO-13, xem `returns-slot.ts`). */
  returnsSlot?: OrderReturnsSlot;
  /** Khe trợ lý "Vì sao đơn chưa chạy?" (xem `assistant-slot.ts`). */
  assistantSlot?: OrderAssistantSlot;
  /** Khe nút chuyển nhanh sang màn kho / vận chuyển của đơn (WF-04, xem `flow-slot.ts`). */
  flowSlot?: OrderFlowSlot;
  /** Khe liên kết của từng đợt giao trên thẻ "Lịch giao" (xem `flow-slot.ts`). */
  batchFlowSlot?: OrderBatchFlowSlot;
}

const deliveredShipments = (order: Order) =>
  order.shipments.filter((shipment) => shipment.status === "DELIVERED");

/** @param contract hợp đồng đang hiệu lực; null = chưa có, đã huỷ, hoặc chưa đọc được */
export function settlementSlotProps(
  order: Order,
  contract: SalesContract | null,
  completionHeld: boolean | null,
): OrderSettlementSlotProps {
  return {
    orderId: order.orderId,
    orderNumber: order.orderNumber,
    status: order.status,
    deliveredAt: order.deliveredAt ?? null,
    completedAt: order.completedAt ?? null,
    closedAt: order.closedAt ?? null,
    deliveredShipmentIds: deliveredShipments(order).map(({ shipmentId }) => shipmentId),
    completionHeld,
    settlementReadiness: order.settlementReadiness,
    returnWindowDays: contract?.returnWindowDays ?? null,
    contractPlan: (contract?.paymentPlan ?? []).map((line) => ({
      seq: line.seq,
      amount: line.amount,
      percent: line.percent ?? null,
    })),
  };
}

/** @param contract như `settlementSlotProps`: hạn đổi / trả lấy từ hợp đồng đang hiệu lực */
export function returnsSlotProps(
  order: Order,
  contract: SalesContract | null,
): OrderReturnsSlotProps {
  return {
    orderId: order.orderId,
    orderNumber: order.orderNumber,
    status: order.status,
    deliveredAt: order.deliveredAt ?? null,
    lines: order.lines.map((line) => ({
      lineId: line.lineId,
      sku: line.sku,
      deliveredQuantity: line.deliveredQuantity ?? line.quantity - (line.cancelledQuantity ?? 0),
      customPrinted: line.isCustom,
    })),
    shipments: deliveredShipments(order).map(({ shipmentId, outcomeAt, lines }) => ({
      shipmentId,
      deliveredAt: outcomeAt ?? null,
      lines,
    })),
    returnWindowDays: contract?.returnWindowDays ?? null,
  };
}
