"use client";

import { ORDER_DELIVERY_BATCH_PERMISSIONS, SALES_CONTRACT_PERMISSIONS } from "@/constants";
import { DelayAlertsPanel } from "@/components/backoffice/DelayAlertsPanel";
import { ObjectHeader } from "@/components/shared/ObjectPage";
import { StatusDot } from "@/components/shared/StatusDot";

import { useCompletionHold } from "../completion-hold-queries";
import { returnsSlotProps, settlementSlotProps } from "../detail-slots";
import { heldByLine } from "../flow-selectors";
import { allowedOrderActions, orderActionContextOf } from "../lifecycle";
import { useDeliverySchedule } from "../queries";
import { useSalesContract } from "../sales-contract-queries";
import { isPastContract } from "../selectors";
import { useOrderWaiting } from "../use-order-waiting";

import { OrderActionCard } from "./OrderActionCard";
import { OrderDetailTabs } from "./OrderDetailTabs";
import { OrderHeaderMeta } from "./OrderHeaderMeta";
import { OrderInfoCard } from "./OrderInfoCard";
import { OrderLinesTable } from "./OrderLinesTable";
import { OrderNextStepStrip } from "./OrderNextStepStrip";
import { OrderTotals } from "./OrderTotals";
import { useLineProduction } from "./useLineProduction";

import type { PermissionCode } from "@/lib/auth";
import type { OrderDetailSlots } from "../detail-slots";
import type { Order } from "../types";

/**
 * Trang của một đơn đã tải xong (backoffice-erp-ui B10, GIAO-DIEN §4.2): đầu trang (mã đơn, trạng thái, khách, ngày đặt,
 * thao tác) → MỘT dải "Việc tiếp theo" → khung hồ sơ (vòng đời, tiền, đợt giao tới, chứng từ) → dòng hàng và tổng của đơn
 * → các tab, mở sẵn tab theo giai đoạn của đơn và người xem.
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
  // Cùng query key với khối Hợp đồng — không gọi thêm
  const canReadContract = can(SALES_CONTRACT_PERMISSIONS.read);
  const contract = useSalesContract(order.orderId, canReadContract);
  const liveContract = contract.data && contract.data.status !== "CANCELLED" ? contract.data : null;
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
  const { estimateSlot } = slots;

  return (
    <div className="surface-soft surface-compact">
      <ObjectHeader
        name={order.orderNumber}
        status={<StatusDot domain="order" status={order.status} size="sm" withIcon />}
        meta={<OrderHeaderMeta order={order} can={can} />}
        actions={
          <OrderActionCard
            order={order}
            can={can}
            estimateSlot={estimateSlot}
            flowSlot={slots.flowSlot}
          />
        }
      />
      <OrderNextStepStrip
        order={order}
        can={can}
        canRelease={canRelease}
        estimateSlot={estimateSlot}
        contract={contract.data ?? null}
        contractLoading={contract.isPending && canReadContract}
        waiting={waiting}
      />
      <OrderInfoCard
        order={order}
        can={can}
        schedule={schedule}
        contractNumber={liveContract?.contractNumber ?? null}
      />
      {slots.assistantSlot?.({ orderNumber: order.orderNumber, currency: order.currency })}

      {/* Dữ liệu xem / thao tác nhiều nhất hiện thẳng: cờ trễ, tình trạng sản xuất, dòng hàng */}
      <div className="mb-6 space-y-5">
        {/* Cờ trễ của đơn (docs 17 §4.12 bước 49) — không chặn thao tác nào */}
        <DelayAlertsPanel salesOrderId={order.orderId} />
        {production.notice}
        <OrderLinesTable
          lines={order.lines}
          currency={order.currency}
          held={schedule.data ? heldByLine(schedule.data) : undefined}
          hasShipments={order.shipments.length > 0}
          renderProduction={production.renderCell}
          totals={<OrderTotals order={order} />}
        />
      </div>
      <OrderDetailTabs
        order={order}
        can={can}
        estimateSlot={estimateSlot}
        fulfilmentStage={fulfilmentStage}
        batchFlowSlot={slots.batchFlowSlot}
        waiting={waiting}
        settlement={slots.settlementSlot?.(
          settlementSlotProps(
            order,
            liveContract,
            completionHold.isSuccess ? completionHold.data !== null : null,
          ),
        )}
        returns={slots.returnsSlot?.(returnsSlotProps(order, liveContract))}
      />
    </div>
  );
}
