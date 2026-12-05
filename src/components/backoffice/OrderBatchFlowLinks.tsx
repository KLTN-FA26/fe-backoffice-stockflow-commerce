"use client";

import { ListChecks, Package, Truck } from "lucide-react";

import { ORDER_FLOW_LABELS, SHIPMENT_PERMISSIONS } from "@/constants";
import { usePermissionChecker } from "@/lib/auth";
import { useShipments } from "@/features/shipping/queries";
import { ActionTrigger } from "@/components/shared/ObjectActions";
import { SplitActions } from "@/components/shared/SplitActions";

import { buildBatchFlowLinks } from "./order-flow-links";

import type { LucideIcon } from "lucide-react";
import type { OrderBatchFlowSlotProps } from "@/features/order";
import { ORDER_FLOW_STATUSES } from "@/features/order";
import type { BatchFlowKind } from "./order-flow-links";

const MAX_ROWS = 50;
const ICONS: Record<BatchFlowKind, LucideIcon> = {
  load: Truck,
  shipment: Package,
  plan: ListChecks,
};

/**
 * Liên kết của MỘT đợt giao trên thẻ "Lịch giao" (tab Giao hàng): một nút split — nút chính là chuyến xe của đợt (chưa có
 * thì lô giao, rồi kế hoạch xếp xe), ▾ là các liên kết còn lại. Lô giao thuộc đợt nào theo `ShipmentRow.deliveryBatchId`
 * (BE). Cùng truy vấn với header đơn nên không gọi thêm; không có quyền / lỗi tải / chưa có đích → không hiện gì.
 */
export function OrderBatchFlowLinks({
  orderId,
  status,
  batchId,
  batchSeq,
}: OrderBatchFlowSlotProps) {
  const can = usePermissionChecker();
  const enabled = ORDER_FLOW_STATUSES.includes(status) && can(SHIPMENT_PERMISSIONS.read);
  const shipments = useShipments({ orderId, size: MAX_ROWS }, { enabled });
  const rows = (shipments.data?.items ?? []).filter((row) => row.deliveryBatchId === batchId);
  const [main, ...rest] = buildBatchFlowLinks(rows, can);
  if (!main) return null;
  return (
    <SplitActions
      menuLabel={ORDER_FLOW_LABELS.batchMenuAria(batchSeq)}
      hasMenu={rest.length > 0}
      primary={<ActionTrigger icon={ICONS[main.kind]} label={main.label} href={main.href} />}
    >
      {rest.map((link) => (
        <ActionTrigger key={link.key} icon={ICONS[link.kind]} label={link.label} href={link.href} />
      ))}
    </SplitActions>
  );
}
