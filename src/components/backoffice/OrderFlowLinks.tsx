"use client";

import {
  FULFILLMENT_PICK_PERMISSIONS,
  LOAD_PLAN_PERMISSIONS,
  SHIPMENT_PERMISSIONS,
} from "@/constants";
import { PACK_SHIPMENT_STATUS } from "@/constants/statuses";
import { usePermissionChecker } from "@/lib/auth";
import { useFulfillmentTasks } from "@/features/fulfillment/queries";
import { useLoadPlanCandidates } from "@/features/load-planning/queries";
import { useShipments } from "@/features/shipping/queries";

import { buildOrderFlowLinks, isBatchLink } from "./order-flow-links";

import type { ReactNode } from "react";
import type { OrderFlowLinkItem, OrderFlowSlotProps } from "@/features/order";
import { ORDER_FLOW_STATUSES } from "@/features/order";

const MAX_ROWS = 50;

/**
 * Việc kho của đơn cho header chi tiết đơn (WF-04 UX-Q3): nhiệm vụ lấy hàng / trạm kiểm thùng / lập kế hoạch xếp xe theo
 * trạng thái từng nhiệm vụ và lô. Không tự vẽ nút: gọi `children(links)` để header gộp vào nút split của đơn (nút chính + ▾).
 * Liên kết tới lô giao / kế hoạch / chuyến xe nằm ở thẻ từng đợt giao (`OrderBatchFlowLinks`), không ở header. Nhiệm vụ:
 * BE `GET /fulfillment/tasks?orderId=`, lô giao: `GET /fulfillment/shipments?orderId=`. Mỗi nguồn chỉ gọi khi người xem có
 * quyền đọc; lỗi tải → không có đích tương ứng, không báo lỗi (người đọc vẫn dùng các tab như trước).
 */
export function OrderFlowLinks({
  orderId,
  status,
  children,
}: OrderFlowSlotProps & { children: (links: readonly OrderFlowLinkItem[]) => ReactNode }) {
  const can = usePermissionChecker();
  const inFlow = ORDER_FLOW_STATUSES.includes(status);
  const canTasks = inFlow && can(FULFILLMENT_PICK_PERMISSIONS.read);
  const canShipments = inFlow && can(SHIPMENT_PERMISSIONS.read);
  const tasks = useFulfillmentTasks({ orderId, size: MAX_ROWS }, { enabled: canTasks });
  const shipments = useShipments({ orderId, size: MAX_ROWS }, { enabled: canShipments });
  const taskRows = tasks.data?.items ?? [];
  const shipmentRows = shipments.data?.items ?? [];
  // Ứng viên lập kế hoạch của kho: chỉ cần khi có lô chờ xuất và người xem lập được kế hoạch
  const waiting = shipmentRows.filter(
    (shipment) => shipment.status === PACK_SHIPMENT_STATUS.READY_TO_DISPATCH,
  );
  const warehouseId = waiting[0]?.warehouseId ?? "";
  const canPlan = can(LOAD_PLAN_PERMISSIONS.create) && can(LOAD_PLAN_PERMISSIONS.read);
  const candidates = useLoadPlanCandidates(warehouseId, undefined, canPlan && waiting.length > 0);
  const links = buildOrderFlowLinks({
    tasks: taskRows,
    shipments: shipmentRows,
    unplannedShipmentIds: new Set((candidates.data ?? []).map((candidate) => candidate.shipmentId)),
    can,
  }).filter((link) => !isBatchLink(link));
  return children(links);
}
