"use client";

import { parseAsStringLiteral, useQueryState } from "nuqs";

import { ORDER_DETAIL_TAB_LABELS, ORDER_FINANCE_LABELS } from "@/constants";

import { PageTabPanel, PageTabs } from "@/components/shared/PageTabs";

import { CancellationRequestCard } from "./cancellation/CancellationRequestCard";
import { CompletionHoldCard } from "./completion-hold/CompletionHoldCard";
import { OrderContractSection } from "./contract/OrderContractSection";
import { OrderDeliveryFailureSection } from "./delivery-failure/OrderDeliveryFailureSection";
import { DeliverySchedulePanel } from "./delivery-schedule/DeliverySchedulePanel";
import { OrderDeliveryDocuments } from "./OrderDeliveryDocuments";
import { OrderEstimateCard } from "./OrderEstimateCard";
import { OrderFinanceCard } from "./OrderFinanceCard";
import { OrderFreightMarginCard } from "./freight-margin/OrderFreightMarginCard";
import { OrderHistory } from "./OrderHistory";
import { OrderLotTraceLink } from "./OrderLotTraceLink";
import { OrderPartialShipmentCard } from "./OrderPartialShipmentCard";
import { OrderShipments } from "./OrderShipments";
import { OrderShippingWarehouseCard } from "./OrderShippingWarehouseCard";

import type { ReactNode } from "react";
import type { PermissionCode } from "@/lib/auth";
import type { OrderEstimateSlot } from "../estimate-slot";
import type { OrderBatchFlowSlot } from "../flow-slot";
import type { Order } from "../types";

export const ORDER_DETAIL_TABS = ["contract", "delivery", "returns", "history"] as const;
type TabKey = (typeof ORDER_DETAIL_TABS)[number];

/** Trước khi đơn xác nhận, việc đang làm là hợp đồng + đợt khi ký; giữ công nợ cũng xảy ra lúc ký (docs 15 BR-06). */
const BEFORE_CONFIRMED: readonly Order["status"][] = [
  "Draft",
  "Pending Contract",
  "Pending Payment",
];

/** Tab mặc định theo giai đoạn của đơn (GIAO-DIEN §4.2): trước xác nhận → hợp đồng, từ xác nhận → giao hàng. */
export function defaultOrderTab(order: Pick<Order, "status" | "holdReason">): TabKey {
  const contractStage =
    BEFORE_CONFIRMED.includes(order.status) ||
    (order.status === "On Hold" && order.holdReason === "CREDIT");
  return contractStage ? "contract" : "delivery";
}

/**
 * Các nhóm việc của đơn gom thành 4 tab theo việc dưới bảng dòng hàng (GIAO-DIEN §4.2, backoffice-erp-ui B12) — tab đang
 * chọn trên URL `?tab=`, mặc định theo giai đoạn của đơn. Hợp đồng và thanh toán chung một tab (lịch thanh toán của hợp
 * đồng đặt cạnh các đợt đã thu, không phải chuyển tab để đối chiếu). Mỗi khối vẫn tự ẩn / hiện theo giai đoạn và quyền như
 * trước; thẻ kho / giao hàng chỉ có sau hợp đồng.
 */
export function OrderDetailTabs({
  order,
  can,
  estimateSlot,
  fulfilmentStage,
  settlement,
  returns,
  batchFlowSlot,
}: {
  order: Order;
  can: (code: PermissionCode) => boolean;
  estimateSlot?: OrderEstimateSlot;
  /** Đã qua hợp đồng ký — có việc kho / giao hàng, đợt thanh toán, hoá đơn. */
  fulfilmentStage: boolean;
  /** Khối "Thanh toán, hoá đơn & hoàn tất" do chỗ ghép truyền vào (`settlement-slot.ts`). */
  settlement: ReactNode;
  /** Khối "Trả hàng" do chỗ ghép truyền vào (`returns-slot.ts`). */
  returns: ReactNode;
  /** Khe liên kết của từng đợt giao (chuyến xe / lô giao / kế hoạch) trên thẻ "Lịch giao" (`flow-slot.ts`). */
  batchFlowSlot?: OrderBatchFlowSlot;
}) {
  const fallback = defaultOrderTab(order);
  const [tab, setTab] = useQueryState(
    "tab",
    parseAsStringLiteral(ORDER_DETAIL_TABS).withDefault(fallback),
  );
  return (
    <>
      <PageTabs
        tabs={ORDER_DETAIL_TABS.map((value) => ({ value, label: ORDER_DETAIL_TAB_LABELS[value] }))}
        value={tab}
        onChange={(next) => void setTab(next === fallback ? null : next)}
        idPrefix="order-detail"
        ariaLabel="Thông tin đơn hàng"
      />
      <PageTabPanel idPrefix="order-detail" value={tab}>
        <div className="space-y-5">
          {tab === "contract" && (
            <>
              <OrderContractSection order={order} can={can}>
                <OrderFinanceCard order={order} can={can} />
                {/* Pricing plan §5: freight P/L for `reporting-freight-pnl:READ` only; placement still open (D133) — here for now */}
                <OrderFreightMarginCard orderId={order.orderId} can={can} />
                {/* bo-18: trước hợp đồng ký chưa có đợt / hoá đơn / hoàn tất — một dòng thay cho khối toàn chữ "chưa có" */}
                {fulfilmentStage ? (
                  settlement
                ) : (
                  <p className="text-ink-tertiary text-[0.8125rem]">
                    {ORDER_FINANCE_LABELS.settlementBeforeContract}
                  </p>
                )}
              </OrderContractSection>
            </>
          )}
          {tab === "delivery" && (
            <>
              <DeliverySchedulePanel order={order} can={can} batchFlowSlot={batchFlowSlot} />
              <OrderDeliveryFailureSection order={order} can={can} />
              <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-2">
                <OrderShippingWarehouseCard order={order} can={can} />
                {fulfilmentStage && (
                  <>
                    <CompletionHoldCard order={order} can={can} />
                    <OrderEstimateCard order={order} estimateSlot={estimateSlot} />
                    <OrderPartialShipmentCard order={order} can={can} />
                  </>
                )}
              </div>
              {fulfilmentStage && (
                <>
                  <OrderLotTraceLink orderId={order.orderId} can={can} />
                  <OrderShipments order={order} />
                  <OrderDeliveryDocuments orderId={order.orderId} />
                </>
              )}
            </>
          )}
          {tab === "returns" && (
            <>
              <CancellationRequestCard order={order} can={can} />
              {returns}
            </>
          )}
          {tab === "history" && <OrderHistory orderId={order.orderId} bare />}
        </div>
      </PageTabPanel>
    </>
  );
}
