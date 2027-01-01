"use client";

import { parseAsStringLiteral, useQueryState } from "nuqs";

import { CANCELLATION_REQUEST_PERMISSIONS, ORDER_RETURNS_TAB_EMPTY } from "@/constants";
import { RMA_PERMISSIONS } from "@/constants/returns";

import { useSectionLink } from "@/hooks/use-section-link";

import { EmptyState } from "@/components/shared/EmptyState";
import { PageTabPanel, PageTabs } from "@/components/shared/PageTabs";

import {
  defaultOrderTab,
  ORDER_DETAIL_TAB_NAMES,
  ORDER_DETAIL_TABS,
  ORDER_SECTION_TABS,
  orderTabs,
} from "../detail-tabs";

import { CancellationRequestCard } from "./cancellation/CancellationRequestCard";
import { CancelledMoneyNote } from "./cancellation/CancelledMoneyNote";
import { OrderCancellationPanel } from "./cancellation/OrderCancellationPanel";
import { CompletionHoldCard } from "./completion-hold/CompletionHoldCard";
import { OrderContractSection } from "./contract/OrderContractSection";
import { DeliverySettings } from "./delivery/DeliverySettings";
import { DeliverySchedulePanel } from "./delivery-schedule/DeliverySchedulePanel";
import { FailureCaseSection } from "./failure-case/FailureCaseSection";
import { OrderDeliveryDocuments } from "./OrderDeliveryDocuments";
import { OrderEstimateCard } from "./OrderEstimateCard";
import { OrderHistory } from "./OrderHistory";
import { OrderLotTraceLink } from "./OrderLotTraceLink";
import { OrderPartialShipmentCard } from "./OrderPartialShipmentCard";
import { OrderShipments } from "./OrderShipments";
import { OrderShippingWarehouseCard } from "./OrderShippingWarehouseCard";
import { OrderProgressTab } from "./order-progress/OrderProgressTab";
import { ShortfallCardSection } from "./shortfall/ShortfallCardSection";

import type { ReactNode } from "react";
import type { PermissionCode } from "@/lib/auth";
import type { OrderDetailTab } from "../detail-tabs";
import type { OrderEstimateSlot } from "../estimate-slot";
import type { OrderBatchFlowSlot } from "../flow-slot";
import type { Order } from "../types";
import type { OrderWaiting } from "../use-order-waiting";
import type { ContractWork } from "./contract/useContractWork";

function emptyReturns(
  can: (code: PermissionCode) => boolean,
): keyof typeof ORDER_RETURNS_TAB_EMPTY {
  if (!can(RMA_PERMISSIONS.read)) return "cancellations";
  return can(CANCELLATION_REQUEST_PERMISSIONS.read) ? "both" : "returns";
}

/**
 * Các nhóm việc của đơn gom thành 4 tab theo việc dưới bảng dòng hàng (GIAO-DIEN §4.2, backoffice-erp-ui B12) — tab đang
 * chọn trên URL `?tab=`, mặc định theo giai đoạn của đơn và người xem. Mặc định khác nhau theo người nên tab đã bấm luôn
 * ghi trên URL: gửi địa chỉ cho nhau thì mở đúng tab đó. Hợp đồng và thanh toán chung một tab (lịch thanh toán của hợp
 * đồng đặt cạnh các đợt đã thu, không phải chuyển tab để đối chiếu). Mỗi khối vẫn tự ẩn / hiện theo giai đoạn và quyền như
 * trước; thẻ kho / giao hàng chỉ có sau hợp đồng. While the contract is being written (`work.editing`) the row of tabs
 * steps aside: the form is all the page shows.
 */
export function OrderDetailTabs({
  order,
  can,
  estimateSlot,
  fulfilmentStage,
  settlement,
  returns,
  batchFlowSlot,
  waiting,
  work,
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
  /** Khe liên kết của từng đợt giao (chuyến xe / lô giao / kế hoạch) trong bảng "Lịch giao" (`flow-slot.ts`). */
  batchFlowSlot?: OrderBatchFlowSlot;
  /** Việc chờ quyết trong từng tab: số trên tab, cùng số với dải "Việc tiếp theo". */
  waiting: OrderWaiting;
  /** The order's contract and the work on it (`useContractWork`). */
  work: ContractWork;
}) {
  const tabs = orderTabs(order, can);
  const preferred = defaultOrderTab(order, can);
  const fallback = tabs.includes(preferred) ? preferred : "delivery";
  const [urlTab, setTab] = useQueryState("tab", parseAsStringLiteral(ORDER_DETAIL_TABS));
  const chosen = urlTab && tabs.includes(urlTab) ? urlTab : fallback;
  const tab = work.editing ? "contract" : chosen;
  const openTab = (next: OrderDetailTab) => void setTab(next);
  useSectionLink(ORDER_SECTION_TABS, openTab);
  const counts: Partial<Record<OrderDetailTab, number>> = {
    delivery: waiting.deliveryFailures + waiting.shortfalls,
    returns: waiting.cancellationRequests,
  };
  return (
    <>
      {!work.editing && (
        <PageTabs
          tabs={tabs.map((value) => ({
            value,
            label: ORDER_DETAIL_TAB_NAMES[value],
            count: counts[value] || undefined,
          }))}
          value={tab}
          onChange={openTab}
          idPrefix="order-detail"
          ariaLabel="Thông tin đơn hàng"
        />
      )}
      <PageTabPanel idPrefix="order-detail" value={tab}>
        <div className="space-y-5">
          {tab === "contract" && (
            <OrderContractSection order={order} can={can} work={work}>
              <CancelledMoneyNote order={order} />
              {fulfilmentStage && settlement}
            </OrderContractSection>
          )}
          {tab === "delivery" && (
            <>
              <DeliverySchedulePanel order={order} can={can} batchFlowSlot={batchFlowSlot} />
              <FailureCaseSection order={order} can={can} />
              <ShortfallCardSection order={order} can={can} />
              <DeliverySettings>
                <OrderShippingWarehouseCard order={order} can={can} />
                {fulfilmentStage && (
                  <>
                    <OrderPartialShipmentCard order={order} can={can} />
                    <OrderEstimateCard order={order} estimateSlot={estimateSlot} />
                    <CompletionHoldCard order={order} can={can} />
                    <OrderLotTraceLink orderId={order.orderId} can={can} />
                  </>
                )}
              </DeliverySettings>
              {fulfilmentStage && (
                <>
                  <OrderShipments order={order} />
                  <OrderDeliveryDocuments orderId={order.orderId} />
                </>
              )}
            </>
          )}
          {tab === "returns" && (
            <>
              {/* Both cards hide themselves when there is nothing to show; the empty state appears only then (`peer-empty`) */}
              <div className="peer space-y-5 empty:hidden">
                <OrderCancellationPanel order={order} />
                <CancellationRequestCard order={order} can={can} />
                {returns}
              </div>
              <div className="hidden peer-empty:block">
                <EmptyState title={ORDER_RETURNS_TAB_EMPTY[emptyReturns(can)]} />
              </div>
            </>
          )}
          {tab === "progress" && <OrderProgressTab orderId={order.orderId} />}
          {tab === "history" && <OrderHistory orderId={order.orderId} bare />}
        </div>
      </PageTabPanel>
    </>
  );
}
