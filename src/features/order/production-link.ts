import {
  ADMIN_ROUTES,
  ORDER_STATUS_GROUP_DISPLAY,
  PRODUCTION_ORDER_PERMISSIONS,
} from "@/constants";

import type { PermissionCode } from "@/lib/auth";
import type { Order } from "./types";

/**
 * Lối "Lập đơn sản xuất" từ chi tiết đơn bán: lịch sản xuất mở thẳng hộp Lập của đợt còn thiếu của đơn này. Chỉ người lập
 * được Đơn sản xuất thấy. UI-only — Backend phải re-check (production-orders:CREATE).
 */
export const drawUpHrefFor = (
  order: Pick<Order, "orderId" | "status" | "shippingWarehouseId" | "holdReason">,
  can: (code: PermissionCode) => boolean,
): string | undefined =>
  can(PRODUCTION_ORDER_PERMISSIONS.create) &&
  (order.status === ORDER_STATUS_GROUP_DISPLAY.CONFIRMED ||
    order.status === ORDER_STATUS_GROUP_DISPLAY.AWAITING_STOCK) &&
  !!order.shippingWarehouseId &&
  order.holdReason == null
    ? ADMIN_ROUTES.productionScheduleDrawUpFor(order.orderId)
    : undefined;
