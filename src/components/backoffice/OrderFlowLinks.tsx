"use client";

import Link from "next/link";

import {
  FULFILLMENT_PICK_PERMISSIONS,
  LOAD_PLAN_PERMISSIONS,
  ORDER_FLOW_LABELS,
  SHIPMENT_PERMISSIONS,
} from "@/constants";
import { PACK_SHIPMENT_STATUS } from "@/constants/statuses";
import { usePermissionChecker } from "@/lib/auth";
import { useFulfillmentTasks } from "@/features/fulfillment/queries";
import { useLoadPlanCandidates } from "@/features/load-planning/queries";
import { useShipments } from "@/features/shipping/queries";
import { Button } from "@/components/ui/button";

import { buildOrderFlowLinks } from "./order-flow-links";

import type { OrderFlowSlotProps } from "@/features/order";
import { ORDER_FLOW_STATUSES } from "@/features/order";

const MAX_ROWS = 50;

/**
 * Hàng nút ở header chi tiết đơn (WF-04 UX-Q3): đi thẳng tới nhiệm vụ lấy hàng / trạm kiểm thùng / lô giao / lập kế hoạch
 * xếp xe / chuyến xe của đơn, theo trạng thái từng nhiệm vụ và lô — không phải tìm qua tab và mã. Nhiệm vụ: BE
 * `GET /fulfillment/tasks?orderId=`, lô giao: `GET /fulfillment/shipments?orderId=`. Mỗi nguồn chỉ gọi khi người xem có
 * quyền đọc; lỗi tải → không hiện nút tương ứng, không báo lỗi (người đọc vẫn dùng các tab như trước).
 */
export function OrderFlowLinks({ orderId, status }: OrderFlowSlotProps) {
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
  });
  if (links.length === 0) return null;
  return (
    <nav aria-label={ORDER_FLOW_LABELS.groupAria} className="flex flex-wrap gap-2 lg:justify-end">
      {links.map((link) => (
        <Button
          key={link.key}
          asChild
          variant="outline"
          size="sm"
          className="h-(--action-h) rounded-(--action-radius) px-(--action-px)"
        >
          <Link href={link.href}>{link.label}</Link>
        </Button>
      ))}
    </nav>
  );
}
