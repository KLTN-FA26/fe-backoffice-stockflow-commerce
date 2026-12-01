"use client";

import { DELIVERY_FAILURE_CASE_LABELS, ORDER_PERMISSIONS } from "@/constants";

import { blocksRemainderClosure, mayHaveDeliveryFailures } from "../../delivery-failure-lifecycle";
import { useOrderDeliveryFailures } from "../../delivery-failure-queries";

import type { PermissionCode } from "@/lib/auth";
import type { OrderAction } from "../../lifecycle";
import type { Order } from "../../types";

/**
 * "Đóng phần còn lại" khi đơn có hàng hoàn (§2.E mục 3): BE trả 409 ORDER_DELIVERY_FAILURE_USE_DECISION khi còn hàng đang
 * về chờ quyết, ca `OPEN` đơn còn nợ, hoặc ca `REDELIVERY` — FE ẩn nút và chỉ sang "Chấm dứt" trên ca. Chỉ tải ca khi nút
 * có thể hiện và đơn có thể có ca; đang tải → ẩn (không nháy nút); lỗi tải → giữ nút (BE vẫn re-check).
 * UI-only — Backend phải re-check.
 */
export function useRemainderClosureGate(
  order: Pick<Order, "orderId" | "shipments" | "holdReason">,
  actions: readonly OrderAction[],
  can: (code: PermissionCode) => boolean,
): { actions: readonly OrderAction[]; hint: string | null } {
  const offered = actions.some((action) => action.code === "remainder-closure");
  const check = offered && mayHaveDeliveryFailures(order) && can(ORDER_PERMISSIONS.read);
  const query = useOrderDeliveryFailures(order.orderId, { enabled: check });
  if (!check || query.isError) return { actions, hint: null };
  const blocked = query.isPending || blocksRemainderClosure(query.data);
  if (!blocked) return { actions, hint: null };
  return {
    actions: actions.filter((action) => action.code !== "remainder-closure"),
    hint: query.isPending ? null : DELIVERY_FAILURE_CASE_LABELS.remainderClosureBlocked,
  };
}
