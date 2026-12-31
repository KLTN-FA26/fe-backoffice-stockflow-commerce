"use client";

import { parseAsStringLiteral, useQueryState } from "nuqs";

import { ORDER_DELIVERY_BATCH_PERMISSIONS } from "@/constants";

import { DelayAlertsPanel } from "@/components/backoffice/DelayAlertsPanel";
import { ObjectHeader } from "@/components/shared/ObjectPage";
import { StatusDot } from "@/components/shared/StatusDot";

import { useCompletionHold } from "../completion-hold-queries";
import { takesSupplement } from "../contract-amendment";
import { returnsSlotProps, settlementSlotProps } from "../detail-slots";
import { ORDER_DETAIL_TABS } from "../detail-tabs";
import { allowedOrderActions, orderActionContextOf } from "../lifecycle";
import { useDeliverySchedule } from "../queries";
import { isPastContract } from "../selectors";
import { useOrderWaiting } from "../use-order-waiting";
import {
  ContractLegalNotice,
  ContractOwnerNote,
  ContractStartAction,
} from "./contract/ContractStartAction";
import { OrderSupplementAction } from "./contract/OrderSupplementAction";
import { useContractWork } from "./contract/useContractWork";
import { OrderActionCard } from "./OrderActionCard";
import { OrderDetailTabs } from "./OrderDetailTabs";
import { OrderNextStepStrip } from "./OrderNextStepStrip";
import { OrderProgressHead } from "./OrderProgressHead";
import { OrderSheet } from "./sheet/OrderSheet";
import { useLineProduction } from "./useLineProduction";

import type { PermissionCode } from "@/lib/auth";
import type { OrderDetailSlots } from "../detail-slots";
import type { Order } from "../types";

/**
 * Trang của một đơn đã tải xong (backoffice-erp-ui B10, B11c), in the quote's own order (owner 30/12/2026): number, status
 * and the one main button → how far the order has come → the next step → the order as one paper, its total last → the
 * tabs. An order without a contract has "Lập hợp đồng" as that main button; while the contract is being written the page
 * shows the contract alone.
 */
export function OrderDetailBody({
  order,
  can,
  slots,
}: {
  order: Order;
  can: (code: PermissionCode) => boolean;
  slots: OrderDetailSlots;
}) {
  // Trước khi có hợp đồng ký, đơn chưa có việc kho / giao: không hiện các thẻ đó (giữ hoàn tất, giao một phần, vận đơn).
  const fulfilmentStage = isPastContract(order.status);
  const work = useContractWork(order, can);
  const [, setTab] = useQueryState("tab", parseAsStringLiteral(ORDER_DETAIL_TABS));
  // WF-05 GH-2: cùng key với thẻ "Giữ hoàn tất" (không gọi thêm) — điều kiện tự hoàn tất của khối thanh toán
  const completionHold = useCompletionHold(order.orderId);
  // L9: thùng đã giữ theo dòng (cột "Đã giữ") và đợt giao tới — cùng key với lịch giao của tab Giao hàng.
  // UI-only — Backend phải re-check (GET /orders/{id}/delivery-batches, sales-order-delivery-batches:READ)
  const schedule = useDeliverySchedule(order.orderId, {
    enabled: can(ORDER_DELIVERY_BATCH_PERMISSIONS.read) && fulfilmentStage,
  });
  const production = useLineProduction(order, can);
  const waiting = useOrderWaiting(order, can);
  // Lệnh "Xuất kho" có trong thao tác được phép (trạng thái + quyền) — dải việc tiếp theo đặt nút ở đó (L2/L3)
  const canRelease = allowedOrderActions(order.status, can, orderActionContextOf(order)).some(
    (action) => action.code === "release",
  );
  const startsContract = work.actions.includes("create");
  const { estimateSlot } = slots;

  return (
    <div className="surface-soft surface-compact content-max">
      {!work.editing && (
        <>
          <ObjectHeader
            name={order.orderNumber}
            status={<StatusDot domain="order" status={order.status} size="sm" withIcon />}
            actions={
              <OrderActionCard
                order={order}
                can={can}
                estimateSlot={estimateSlot}
                flowSlot={slots.flowSlot}
                lead={
                  startsContract ? (
                    <ContractStartAction work={work} onStart={() => void setTab("contract")} />
                  ) : undefined
                }
                leadNote={
                  startsContract ? <ContractOwnerNote order={order} work={work} /> : undefined
                }
                supplement={
                  takesSupplement(order, can) ? (
                    <OrderSupplementAction order={order} work={work} />
                  ) : undefined
                }
              />
            }
          />
          <OrderProgressHead order={order} can={can} />
          <ContractLegalNotice order={order} work={work} />
          <OrderNextStepStrip
            order={order}
            can={can}
            canRelease={canRelease}
            estimateSlot={estimateSlot}
            contract={work.contract}
            contractLoading={work.query.isPending && work.canRead}
            contractFailed={work.query.isError}
            stepInHeader={startsContract}
            waiting={waiting}
          />
          <div className="mb-6 space-y-5">
            {/* Cờ trễ của đơn (docs 17 §4.12 bước 49) — không chặn thao tác nào */}
            <DelayAlertsPanel salesOrderId={order.orderId} />
            {production.notice}
            <OrderSheet
              order={order}
              can={can}
              schedule={schedule}
              contractNumber={work.live?.contractNumber ?? null}
              renderProduction={production.renderCell}
            />
            {slots.assistantSlot?.({ orderNumber: order.orderNumber, currency: order.currency })}
          </div>
        </>
      )}
      <OrderDetailTabs
        order={order}
        can={can}
        estimateSlot={estimateSlot}
        fulfilmentStage={fulfilmentStage}
        batchFlowSlot={slots.batchFlowSlot}
        waiting={waiting}
        work={work}
        settlement={slots.settlementSlot?.(
          settlementSlotProps(
            order,
            work.live,
            completionHold.isSuccess ? completionHold.data !== null : null,
          ),
        )}
        returns={slots.returnsSlot?.(returnsSlotProps(order, work.live))}
      />
    </div>
  );
}
