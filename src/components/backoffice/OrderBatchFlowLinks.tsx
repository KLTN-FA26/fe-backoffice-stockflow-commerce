"use client";

import Link from "next/link";

import { SHIPMENT_PERMISSIONS } from "@/constants";
import { usePermissionChecker } from "@/lib/auth";
import { useShipments } from "@/features/shipping/queries";
import { ORDER_FLOW_STATUSES } from "@/features/order";

import { buildBatchFlowLinks } from "./order-flow-links";

import type { OrderBatchFlowSlotProps } from "@/features/order";

const MAX_ROWS = 50;

/**
 * Liên kết của MỘT đợt giao trong bảng "Lịch giao" (tab Giao hàng): chuyến xe, lô giao, kế hoạch xếp xe của đợt, mỗi đích
 * một dòng chữ dưới trạng thái của đợt. Lô giao thuộc đợt nào theo `ShipmentRow.deliveryBatchId` (BE). Cùng truy vấn với
 * header đơn nên không gọi thêm; không có quyền / lỗi tải / chưa có đích → không hiện gì.
 */
export function OrderBatchFlowLinks({ orderId, status, batchId }: OrderBatchFlowSlotProps) {
  const can = usePermissionChecker();
  const enabled = ORDER_FLOW_STATUSES.includes(status) && can(SHIPMENT_PERMISSIONS.read);
  const shipments = useShipments({ orderId, size: MAX_ROWS }, { enabled });
  const rows = (shipments.data?.items ?? []).filter((row) => row.deliveryBatchId === batchId);
  const links = buildBatchFlowLinks(rows, can);
  if (links.length === 0) return null;
  return (
    <ul className="mt-1.5 space-y-0.5 text-[0.8125rem]">
      {links.map((link) => (
        <li key={link.key}>
          <Link href={link.href} className="text-accent-text break-words hover:underline">
            {link.label}
          </Link>
        </li>
      ))}
    </ul>
  );
}
