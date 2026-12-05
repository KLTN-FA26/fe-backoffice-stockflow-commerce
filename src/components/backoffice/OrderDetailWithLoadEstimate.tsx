"use client";

import { NextStepsPanel } from "@/features/assistant/slots";
import { LoadEstimateButton, OrderLoadEstimateCard } from "@/features/load-planning";
import { OrderDetail } from "@/features/order";
import { OrderReturnsCard } from "@/features/return";

import { OrderBatchFlowLinks } from "./OrderBatchFlowLinks";
import { OrderFlowLinks } from "./OrderFlowLinks";
import { OrderSettlementPanel } from "./OrderSettlementPanel";

import type {
  OrderBatchFlowSlot,
  OrderEstimateSlot,
  OrderFlowSlot,
  OrderReturnsSlot,
  OrderSettlementSlot,
} from "@/features/order";
import type { OrderAssistantSlot } from "@/features/order/assistant-slot";

/**
 * Chỗ ghép màn chi tiết đơn với "Ước tính xếp xe" (SCRUM-287 F3). Hai feature không import chéo nhau
 * (feature-architecture.md), nên đây — một component client ở lớp ghép, được `page.tsx` dùng — là nơi duy nhất biết cả
 * hai: đưa ước tính của `load-planning` vào khe `estimateSlot` của `order` — thẻ "Xếp xe" (tình trạng ước tính ở kho xuất
 * hiện tại, HOP-DONG-API-1 §E5) hoặc nút trong hộp thoại xuất kho. Khe là hàm nên không truyền thẳng từ Server Component
 * của `page.tsx` được.
 */
const renderEstimate: OrderEstimateSlot = ({ placement, ...props }) =>
  placement === "order-card" ? (
    <OrderLoadEstimateCard
      orderId={props.orderId}
      orderNumber={props.orderNumber}
      released={props.released}
      lines={props.lines}
    />
  ) : (
    <LoadEstimateButton {...props} />
  );
/** WF-05 BO-10: thanh toán (`payment`), hoá đơn (`einvoice`) và điều kiện hoàn tất trên màn đơn. */
const renderSettlement: OrderSettlementSlot = (props) => <OrderSettlementPanel {...props} />;
/** WF-05 BO-13: yêu cầu trả hàng của đơn và nút Sale mở thay khách (`return`). */
const renderReturns: OrderReturnsSlot = (props) => <OrderReturnsCard {...props} />;
/** Kế hoạch v2 FE-4a: "Vì sao đơn chưa chạy?" của trợ lý (`assistant`) — tự ẩn khi cờ `ASSISTANT_UI` tắt / thiếu quyền. */
const renderAssistant: OrderAssistantSlot = ({ orderNumber, currency }) => (
  <NextStepsPanel orderNumber={orderNumber} currency={currency} />
);

/** WF-04 UX-Q3: việc kho của đơn (nhiệm vụ lấy hàng / trạm kiểm thùng / lập kế hoạch xếp xe) gộp vào nút split ở header. */
const renderFlow: OrderFlowSlot = (props) => <OrderFlowLinks {...props} />;

/** Liên kết của từng đợt giao (chuyến xe / lô giao / kế hoạch xếp xe) trên thẻ "Lịch giao" của tab Giao hàng. */
const renderBatchFlow: OrderBatchFlowSlot = (props) => <OrderBatchFlowLinks {...props} />;

export function OrderDetailWithLoadEstimate({ params }: { params: Promise<{ id: string }> }) {
  return (
    <OrderDetail
      params={params}
      estimateSlot={renderEstimate}
      settlementSlot={renderSettlement}
      returnsSlot={renderReturns}
      assistantSlot={renderAssistant}
      flowSlot={renderFlow}
      batchFlowSlot={renderBatchFlow}
    />
  );
}
