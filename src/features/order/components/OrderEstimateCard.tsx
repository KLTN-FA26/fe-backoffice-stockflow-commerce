"use client";

import { ORDER_ESTIMATE_CARD_LABELS } from "@/constants";

import { ORDER_ESTIMATE_CARD_STATUSES, ORDER_ESTIMATE_UNRELEASED_STATUSES } from "../estimate-slot";

import type { OrderEstimateSlot } from "../estimate-slot";
import type { Order } from "../types";

interface OrderEstimateCardProps {
  order: Pick<Order, "orderId" | "orderNumber" | "status" | "lines">;
  /** Khe "Ước tính xếp xe" cho đơn đã release (xem `estimate-slot.ts`). */
  estimateSlot?: OrderEstimateSlot;
}

/**
 * Thẻ "Xếp xe" của đơn (HOP-DONG-API-1 §E5, SCRUM-287 F3): chỗ cắm tình trạng ước tính xếp xe ở kho xuất hiện tại. Chỉ
 * hiện khi trạng thái đơn nằm trong danh sách của §E5 và chỗ ghép có truyền khe; khe tự ẩn khi người xem không có quyền
 * đọc ước tính, đơn chưa có kho xuất hoặc kho xuất ngoài phạm vi của họ.
 */
export function OrderEstimateCard({ order, estimateSlot }: OrderEstimateCardProps) {
  const estimate = ORDER_ESTIMATE_CARD_STATUSES.includes(order.status)
    ? estimateSlot?.({
        placement: "order-card",
        orderId: order.orderId,
        orderNumber: order.orderNumber,
        warehouseId: null,
        released: !ORDER_ESTIMATE_UNRELEASED_STATUSES.includes(order.status),
        lines: order.lines,
      })
    : null;
  if (!estimate) return null;
  // `empty:hidden`: chỗ ghép có thể trả phần tử không render gì (thiếu quyền ước tính) — khi đó thẻ ẩn hẳn
  return (
    <section
      aria-label={ORDER_ESTIMATE_CARD_LABELS.title}
      className="border-border-default bg-bg-surface rounded-[var(--card-radius)] border p-[var(--card-pad)] shadow-(--card-shadow) empty:hidden"
    >
      {estimate}
    </section>
  );
}
