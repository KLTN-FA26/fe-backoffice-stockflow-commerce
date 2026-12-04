/**
 * Lô hàng hoàn về — vòng đời ca + action-gating (WF-05 GH-1, D58; docs 17 §4.15 bước 61–67, §5.7).
 *
 * Bảng chuyển trạng thái chép từ BE `DeliveryFailureCase` (`feat/wf05-rto-redelivery`):
 * - OPEN → REDELIVERY (Sale quyết giao lại riêng / kèm đợt sau) hoặc CANCELLED (chấm dứt; kho tất toán hàng lỗi bên vận chuyển).
 * - REDELIVERY → OPEN (rút quyết định khi chưa release, hoặc BE tự rút khi lỡ chuyến), REDELIVERED (chuyến giao lại bàn
 *   giao), CANCELLED (chấm dứt — rút luôn chuyến giao lại chưa bàn giao).
 * - REDELIVERED, CANCELLED: đóng (`Status#isClosed`).
 * Nút nào hiện do BE tính (`decisionOptions`); FE chỉ thêm lớp quyền và chặn trạng thái không có cạnh tương ứng.
 * UI-only — Backend phải re-check (DELIVERY_FAILURE_INVALID_TRANSITION, @RequiresPermission).
 */

import { DELIVERY_FAILURE_UNDECIDED_STATUSES, ORDER_PERMISSIONS } from "@/constants";

import type { PermissionCode } from "@/lib/auth";
import type { TerminationContext } from "./delivery-failure-input-schemas";
import type { DeliveryFailureCase, DeliveryFailureCaseStatus } from "./delivery-failure-schemas";
import type { Order, OrderShipment } from "./types";

export const DELIVERY_FAILURE_TRANSITIONS: Readonly<
  Record<DeliveryFailureCaseStatus, readonly DeliveryFailureCaseStatus[]>
> = {
  OPEN: ["REDELIVERY", "CANCELLED"],
  REDELIVERY: ["OPEN", "REDELIVERED", "CANCELLED"],
  REDELIVERED: [],
  CANCELLED: [],
  // Trạng thái BE thêm sau: FE không đoán — không thao tác
  UNKNOWN: [],
};

export type DeliveryFailureActionCode =
  "redeliver-own-trip" | "redeliver-with-next-batch" | "terminate" | "withdraw";

type GatedCase = Pick<DeliveryFailureCase, "status" | "decisionOptions" | "nextBatch">;

/**
 * Thao tác trên một ca, theo `decisionOptions` của BE (§2.B) + quyền: giao lại / rút cần `sales-order-holds:UPDATE`,
 * chấm dứt cần `sales-order-cancellations:UPDATE`. `WITH_NEXT_BATCH` chỉ khi có `nextBatch`. Lựa chọn mà trạng thái ca
 * không có cạnh tương ứng (dữ liệu lệch) thì bỏ. Mọi Sale đều quyết được, kể cả ca của khách mình không phụ trách (BE ghi
 * "làm hộ") — FE không chặn theo người phụ trách.
 */
export function allowedDeliveryFailureActions(
  failure: GatedCase,
  can: (code: PermissionCode) => boolean,
): DeliveryFailureActionCode[] {
  const edges = DELIVERY_FAILURE_TRANSITIONS[failure.status];
  const options = new Set(failure.decisionOptions);
  const canDecide = can(ORDER_PERMISSIONS.hold);
  const actions: DeliveryFailureActionCode[] = [];
  if (canDecide && edges.includes("REDELIVERY")) {
    if (options.has("OWN_TRIP")) actions.push("redeliver-own-trip");
    if (options.has("WITH_NEXT_BATCH") && failure.nextBatch) {
      actions.push("redeliver-with-next-batch");
    }
  }
  if (options.has("TERMINATE") && edges.includes("CANCELLED") && can(ORDER_PERMISSIONS.cancel)) {
    actions.push("terminate");
  }
  if (options.has("WITHDRAW") && edges.includes("OPEN") && canDecide) actions.push("withdraw");
  return actions;
}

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
 * Ngữ cảnh hộp thoại chấm dứt (§2.C'): `cause` bắt buộc khi ca `OPEN`; bản ghi lạc chỉ đóng chính nó (không căn cứ, không
 * phí, không đụng ca khác); còn lại cần nguyên nhân cho MỖI ca `OPEN` khác của đơn, kể cả ca hàng đang về. `failure` null =
 * chấm dứt khi chưa có ca.
 */
export function terminationContext(
  failure: Pick<DeliveryFailureCase, "caseId" | "status" | "awaitingDecision"> | null,
  cases: readonly Pick<DeliveryFailureCase, "caseId" | "status">[],
): TerminationContext {
  const strayRecord = failure !== null && isStrayRecord(failure);
  return {
    needsCause: failure?.status === "OPEN",
    strayRecord,
    otherOpenCaseIds: strayRecord
      ? []
      : cases
          .filter((other) => other.status === "OPEN" && other.caseId !== failure?.caseId)
          .map((other) => other.caseId),
  };
}

/**
 * "Đóng phần còn lại" bị BE từ chối (409 ORDER_DELIVERY_FAILURE_USE_DECISION) khi còn hàng đang về chờ quyết, ca `OPEN`
 * đơn còn nợ, hoặc ca `REDELIVERY` (§2.E mục 3) — FE ẩn nút và chỉ sang "Chấm dứt" trên ca.
 */
export function blocksRemainderClosure(
  cases: readonly Pick<DeliveryFailureCase, "status" | "awaitingDecision">[],
): boolean {
  return cases.some((failure) => isAwaitingDecision(failure) || failure.status === "REDELIVERY");
}

/**
 * Lịch sử: mới nhất trước (BE trả `openedAt` tăng dần). So theo thời điểm (offset khác nhau vẫn đúng); giá trị không
 * parse được xếp cuối, không làm hỏng danh sách.
 */
export function newestFirst<T extends Pick<DeliveryFailureCase, "openedAt">>(
  cases: readonly T[],
): T[] {
  const time = (value: string) => {
    const parsed = Date.parse(value);
    return Number.isNaN(parsed) ? Number.NEGATIVE_INFINITY : parsed;
  };
  return [...cases].sort((a, b) => time(b.openedAt) - time(a.openedAt));
}

/**
 * Chấm dứt khi CHƯA có ca (`POST /orders/{id}/delivery-failures/cancellation`): đơn giữ vì giao thất bại VÀ có lô bên vận chuyển đã
 * báo hoàn mà chưa có ca. BE `uncased` còn xét "lô còn nợ đơn vị" (FE không biết) → BE vẫn có thể từ chối (409).
 */
export function canCancelWithoutCase(
  order: Pick<Order, "status" | "holdReason" | "shipments">,
  cases: readonly Pick<DeliveryFailureCase, "shipmentId">[],
  can: (code: PermissionCode) => boolean,
): boolean {
  if (!isDeliveryFailureHold(order)) return false;
  if (!can(ORDER_PERMISSIONS.cancel)) return false;
  const cased = new Set(cases.map((failure) => failure.shipmentId));
  return order.shipments.some(
    (shipment) => shipment.status === "RETURNED" && !cased.has(shipment.shipmentId),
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
