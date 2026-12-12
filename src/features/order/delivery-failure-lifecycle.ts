/**
 * Ca giao thất bại — điều kiện đọc chung của đơn (ca cũ D58 lẫn ca P7; docs 17 §4.15, §5.7). Vòng đời + nút của ca P7:
 * `failure-case-lifecycle.ts`; ca cũ (`legacy`) chỉ đọc. UI-only — Backend phải re-check.
 */

import { DELIVERY_FAILURE_UNDECIDED_STATUSES, ORDER_PERMISSIONS } from "@/constants";

import type { PermissionCode } from "@/lib/auth";
import type { DeliveryFailureCase } from "./delivery-failure-schemas";
import type { Order, OrderShipment } from "./types";

/** Đơn đang giữ vì hàng hoàn chờ quyết (D58) — gỡ bằng quyết định ca, không gỡ tay. */
export function isDeliveryFailureHold(order: Pick<Order, "status" | "holdReason">): boolean {
  return order.status === "On Hold" && order.holdReason === "DELIVERY_FAILED";
}

/** Đơn có thể có ca: đang giữ vì giao thất bại, hoặc có lô bên vận chuyển báo không giao được / đã hoàn (ca mở ngay khi báo). */
export function mayHaveDeliveryFailures(order: Pick<Order, "shipments" | "holdReason">): boolean {
  return (
    order.holdReason === "DELIVERY_FAILED" ||
    order.shipments.some(
      (shipment) => shipment.status === "RETURNED" || shipment.status === "DELIVERY_FAILED",
    )
  );
}

/** Ca chưa đóng. */
export function isUndecidedCase(failure: Pick<DeliveryFailureCase, "status">): boolean {
  return (DELIVERY_FAILURE_UNDECIDED_STATUSES as readonly string[]).includes(failure.status);
}

/** Bản ghi `OPEN` lạc: đơn không còn nợ hàng của lô (§2.C', §4 "đơn có yêu cầu trả hàng"). */
export function isStrayRecord(failure: Pick<DeliveryFailureCase, "status" | "awaitingDecision">) {
  return failure.status === "OPEN" && !failure.awaitingDecision;
}

/** Ca còn chờ Sale quyết (đơn giữ tới khi ca cuối được quyết). */
export function isAwaitingDecision(
  failure: Pick<DeliveryFailureCase, "status" | "awaitingDecision">,
) {
  return failure.status === "OPEN" && failure.awaitingDecision;
}

/**
 * "Đóng phần còn lại" thông thường bị chặn khi đơn có ca chưa đóng (docs 17 §4.15 bước 67; BE 409
 * ORDER_DELIVERY_FAILURE_USE_DECISION) — do khách → chấm dứt trên ca, do bên bán → giao lại. Ca cũ D58 giữ luật cũ: hàng
 * đang về chờ quyết, ca `OPEN` đơn còn nợ, hoặc ca `REDELIVERY`.
 */
export function blocksRemainderClosure(
  cases: readonly Pick<DeliveryFailureCase, "status" | "awaitingDecision" | "legacy">[],
): boolean {
  return cases.some((failure) =>
    failure.legacy
      ? isAwaitingDecision(failure) || failure.status === "REDELIVERY"
      : isUndecidedCase(failure),
  );
}

/** Đơn đã kết thúc (hoặc trạng thái lạ) — không mở "Đóng phần thất lạc". */
const LOST_CLOSURE_BLOCKED_ORDER_STATUSES: readonly Order["status"][] = [
  "Cancelled",
  "Completed",
  "Closed",
  "UNKNOWN",
];

/**
 * "Đóng phần thất lạc" (Q-12, F-5), quyền `sales-lost-shipment-closures:APPROVE`. BE G1 trả `lostClosable` trên mỗi lô:
 * có cờ thì FE theo đúng cờ; vắng (BE cũ) → luật dự phòng DELIVERY_FAILED + LOST. UI-only — Backend re-check (409
 * ORDER_SHIPMENT_NOT_LOST_CLOSABLE).
 */
export function canCloseLostShipment(
  order: Pick<Order, "status">,
  shipment: Pick<OrderShipment, "status" | "failureReason" | "lostClosable">,
  can: (code: PermissionCode) => boolean,
): boolean {
  if (LOST_CLOSURE_BLOCKED_ORDER_STATUSES.includes(order.status)) return false;
  const closable =
    shipment.lostClosable ??
    (shipment.status === "DELIVERY_FAILED" && shipment.failureReason === "LOST");
  return closable && can(ORDER_PERMISSIONS.lostShipmentClosure);
}
