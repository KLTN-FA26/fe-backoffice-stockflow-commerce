import { ORDER_LIFECYCLE_STEP_LABELS, ORDER_STATUS_UNKNOWN } from "@/constants";
import { statusLabelVi } from "@/lib/status-map";

import type { Order } from "../types";

type Status = Order["status"];

export type OrderLifecycleInput = Pick<
  Order,
  | "status"
  | "statusBeforeHold"
  | "holdReason"
  | "releasedAt"
  | "packedAt"
  | "firstLabeledAt"
  | "shippedAt"
  | "deliveredAt"
>;

/**
 * Trạng thái BE → bước đang ở (L8, bảng LUONG-VA-LOI §3). "Đã xuất kho" = READY_TO_FULFILL (BE `OrderStatus`: nghĩa là
 * đã có lệnh xuất kho); đang lấy hàng, đã đóng gói và giao một phần (vào ngay khi trạm kiểm thùng xong một phần, trước
 * bàn giao) là bước "Lấy hàng & kiểm thùng". IN_PRODUCTION là trạng thái cũ, không đơn mới nào vào.
 */
const STEP_OF: Partial<Record<Status, number>> = {
  Draft: 0,
  "Pending Contract": 0,
  "Pending Payment": 1,
  Confirmed: 2,
  "Awaiting Stock": 3,
  "In Production": 3,
  "Ready to Fulfill": 4,
  Picking: 5,
  Packed: 5,
  "Partially Fulfilled": 5,
  Shipped: 6,
  Delivered: 7,
  Completed: 8,
};

const STEP = {
  payment: 1,
  picking: 5,
  transport: 6,
  delivered: 7,
  completed: 8,
} as const;

/** Bước mà nhánh rẽ chen vào, theo mốc thời gian đã có (đơn huỷ, trả hàng không mang trạng thái trước đó). */
function reachedByMilestones(order: OrderLifecycleInput): number {
  if (order.deliveredAt) return STEP.completed;
  if (order.shippedAt) return STEP.delivered;
  if (order.packedAt || order.firstLabeledAt) return STEP.transport;
  if (order.releasedAt) return STEP.picking;
  return 0;
}

/** Nhánh rẽ chen vào thanh ở bước nào — các bước trước đó giữ là đã qua. */
function branchAt(order: OrderLifecycleInput): number {
  switch (order.status) {
    case "On Hold": {
      // Giữ công nợ không có trạng thái trước (BE): xảy ra lúc ký, trước bước thanh toán
      const before = order.statusBeforeHold ? STEP_OF[order.statusBeforeHold] : undefined;
      if (before !== undefined) return before;
      return order.holdReason === "CREDIT" ? STEP.payment : reachedByMilestones(order);
    }
    case "Delivery Failed":
      return STEP.delivered;
    default:
      return reachedByMilestones(order);
  }
}

/**
 * Thanh tiến trình của đơn: 9 bước theo việc thật (`ORDER_LIFECYCLE_STEP_LABELS`). Nhánh rẽ (tạm giữ, giao thất bại, trả
 * hàng, hoàn tiền, huỷ) giữ các bước đã qua — theo `statusBeforeHold` khi có, không thì theo mốc thời gian — và chen tên
 * trạng thái hiện tại vào đúng chỗ làm bước đang ở; các bước sau vẫn hiện (mờ).
 */
export function orderLifecycle(order: OrderLifecycleInput): { steps: string[]; current: number } {
  const steps: string[] = [...ORDER_LIFECYCLE_STEP_LABELS];
  if (order.status === "Closed") return { steps, current: steps.length };
  const step = STEP_OF[order.status];
  if (step !== undefined) return { steps, current: step };
  // Trạng thái BE mới FE chưa hỗ trợ: không đoán đang ở bước nào (trạng thái đã ghi ở header)
  if (order.status === ORDER_STATUS_UNKNOWN) return { steps, current: -1 };
  const at = branchAt(order);
  const label = statusLabelVi(order.status, "order") ?? order.status;
  return { steps: [...steps.slice(0, at), label, ...steps.slice(at)], current: at };
}
