import { ORDER_PERMISSIONS } from "@/constants";

import { mayHaveDeliveryFailures } from "../delivery-failure-lifecycle";
import { useOrderDeliveryFailures } from "../delivery-failure-queries";

import { orderLifecycle, redeliveryStage } from "./order-lifecycle-steps";

import type { PermissionCode } from "@/lib/auth";
import type { Order } from "../types";
import type { OrderLifecycle, OrderLifecycleInput } from "./order-lifecycle-steps";

/**
 * Thanh tiến trình của chi tiết đơn, kể cả chuyến giao lại hàng hoàn (WF-05, chốt 03/12/2026): đơn có thể có ca giao thất
 * bại thì đọc các ca (cùng query với khối "Lô hàng hoàn về", không gọi thêm API) để biết đơn đang giao lại ở bước nào.
 * Chưa tải xong / không có quyền đọc → thanh theo trạng thái như cũ.
 */
export function useOrderLifecycle(
  order: OrderLifecycleInput & Pick<Order, "orderId" | "shipments">,
  can: (code: PermissionCode) => boolean,
): OrderLifecycle {
  const relevant = mayHaveDeliveryFailures(order) && can(ORDER_PERMISSIONS.read);
  const cases = useOrderDeliveryFailures(order.orderId, { enabled: relevant });
  return orderLifecycle(order, relevant ? redeliveryStage(cases.data ?? []) : null);
}
