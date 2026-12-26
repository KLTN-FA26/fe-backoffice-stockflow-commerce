import {
  ORDER_LIFECYCLE_NOTE_LABELS,
  ORDER_LIFECYCLE_STEP_LABELS,
  ORDER_STATUS_UNKNOWN,
} from "@/constants";
import { statusLabelVi } from "@/lib/status-map";

import type { DeliveryFailureCase } from "../delivery-failure-schemas";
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

/** Đơn đang giao lại hàng hoàn ở bước nào (WF-05, chốt 03/12/2026): kiểm thùng, hoặc lấy hàng khi thùng đã cất lên kệ. */
export type RedeliveryStage = "check" | "picking";

export interface OrderLifecycle {
  steps: string[];
  current: number;
  /** Ghi chú chữ đỏ dưới bước (chỉ số bước → chữ), vd "Giao hàng lại" dưới bước Kiểm thùng. */
  alerts: Readonly<Record<number, string>>;
  /** The line ends here, at a step that is not a completion (`LifecycleSteps.endTone`). */
  endTone?: "muted";
}

/**
 * Trạng thái BE → bước đang ở (L8, bảng LUONG-VA-LOI §3). "Đã xuất kho" = READY_TO_FULFILL (BE `OrderStatus`: nghĩa là
 * đã có lệnh xuất kho). Lấy hàng và kiểm thùng là hai bước riêng (chốt 03/12/2026): đang lấy hàng → Lấy hàng; đã đóng gói
 * và giao một phần (vào ngay khi trạm kiểm thùng xong một phần, trước bàn giao) → Kiểm thùng. IN_PRODUCTION là trạng
 * thái cũ, không đơn mới nào vào.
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
  Packed: 6,
  "Partially Fulfilled": 6,
  Shipped: 7,
  Delivered: 8,
  Completed: 9,
};

const STEP = {
  payment: 1,
  picking: 5,
  check: 6,
  transport: 7,
  delivered: 8,
  completed: 9,
} as const;

/**
 * Bước của đơn giao lại hàng hoàn (WF-05, chốt 03/12/2026): ca `REDELIVERY` chưa bàn giao. Chuyến riêng mà mọi thùng còn ở
 * khu xuất thì hệ thống phát hành ngay khi Sale duyệt và lấy luôn tại chỗ (`straightToCheck`) → Kiểm thùng; Sale vừa duyệt,
 * chưa phát hành cũng ở Kiểm thùng. Đã phát hành mà phải lấy hàng (thùng đã cất lên kệ, hoặc đi cùng đợt sau) → Lấy hàng.
 */
export function redeliveryStage(
  cases: readonly Pick<DeliveryFailureCase, "status" | "straightToCheck" | "releasedAt">[],
): RedeliveryStage | null {
  const going = cases.filter((failure) => failure.status === "REDELIVERY");
  if (going.length === 0) return null;
  return going.some((failure) => failure.releasedAt && !failure.straightToCheck)
    ? "picking"
    : "check";
}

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
 * Thanh tiến trình của đơn: 10 bước theo việc thật (`ORDER_LIFECYCLE_STEP_LABELS`). Nhánh rẽ (tạm giữ, giao thất bại, trả
 * hàng, hoàn tiền) giữ các bước đã qua — theo `statusBeforeHold` khi có, không thì theo mốc thời gian — và chen tên trạng
 * thái hiện tại vào đúng chỗ làm bước đang ở; các bước sau vẫn hiện (mờ). Đơn đã huỷ dừng hẳn ở "Đã huỷ": không còn bước
 * nào phía sau. Đơn giao một phần đang giao lại hàng hoàn (`redelivery`) đứng ở bước của chuyến giao lại, kèm ghi chú "Giao
 * hàng lại" dưới bước đó.
 */
export function orderLifecycle(
  order: OrderLifecycleInput,
  redelivery: RedeliveryStage | null = null,
): OrderLifecycle {
  const steps: string[] = [...ORDER_LIFECYCLE_STEP_LABELS];
  if (order.status === "Closed") return { steps, current: steps.length, alerts: {} };
  if (order.status === "Partially Fulfilled" && redelivery) {
    const at = redelivery === "check" ? STEP.check : STEP.picking;
    return { steps, current: at, alerts: { [at]: ORDER_LIFECYCLE_NOTE_LABELS.redelivery } };
  }
  const step = STEP_OF[order.status];
  if (step !== undefined) return { steps, current: step, alerts: {} };
  // Trạng thái BE mới FE chưa hỗ trợ: không đoán đang ở bước nào (trạng thái đã ghi ở header)
  if (order.status === ORDER_STATUS_UNKNOWN) return { steps, current: -1, alerts: {} };
  const at = branchAt(order);
  const label = statusLabelVi(order.status, "order") ?? order.status;
  if (order.status === "Cancelled")
    return { steps: [...steps.slice(0, at), label], current: at + 1, alerts: {}, endTone: "muted" };
  return { steps: [...steps.slice(0, at), label, ...steps.slice(at)], current: at, alerts: {} };
}
