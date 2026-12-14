/**
 * Ca giao thất bại (P7) — vòng đời + action-gating (docs 17 §4.15 bước 64–67, §5.7; GT-1, GT-6, GT-7, GT-30).
 *
 * Bảng "Chuyển tiếp cho phép" §5.7:
 * - Open → Redelivery (giao lại 1 / 2 / 3, chỉ khi hàng hoàn đã nhập kho), Awaiting Customer (do khách, giữ hàng),
 *   Cancelled (do khách, chấm dứt).
 * - Redelivery → Redelivered (shipment giao lại Delivered / Delivered with Exceptions), Open (giao lại thất bại lần nữa,
 *   hoặc Sale rút trước release), Cancelled (do khách, chấm dứt trước bàn giao).
 * - Awaiting Customer → Redelivery (khách hẹn lại), Cancelled.
 * - Redelivered, Cancelled: cuối.
 * Quyết định nào ghi được do BE tính (`allowedDecisions`); FE lọc thêm theo nhóm lỗi Sale đang chọn và cạnh của trạng thái.
 * Ca cũ (`legacy`) chỉ đọc. UI-only — Backend phải re-check (DELIVERY_FAILURE_DECISION_NOT_ALLOWED, @RequiresPermission).
 */

import {
  FAILURE_CUSTOMER_ONLY_DECISIONS,
  FAILURE_REDELIVERY_DECISIONS,
  ORDER_PERMISSIONS,
} from "@/constants";

import type { PermissionCode } from "@/lib/auth";
import type { DeliveryFailureCase, DeliveryFailureCaseStatus } from "./delivery-failure-schemas";
import type {
  FailureDecision,
  FailureDecisionEntry,
  FailureFaultGroup,
} from "./failure-case-schemas";

export const FAILURE_CASE_TRANSITIONS: Readonly<
  Record<DeliveryFailureCaseStatus, readonly DeliveryFailureCaseStatus[]>
> = {
  OPEN: ["REDELIVERY", "AWAITING_CUSTOMER", "CANCELLED"],
  REDELIVERY: ["REDELIVERED", "OPEN", "CANCELLED"],
  AWAITING_CUSTOMER: ["REDELIVERY", "CANCELLED"],
  REDELIVERED: [],
  CANCELLED: [],
  UNKNOWN: [],
};

/** Trạng thái ca sau mỗi quyết định (§5.7). */
const DECISION_TARGET: Readonly<Record<FailureDecision, DeliveryFailureCaseStatus>> = {
  REDELIVER_SEPARATE: "REDELIVERY",
  REDELIVER_WITH_NEXT_BATCH: "REDELIVERY",
  REDELIVER_NEW_ADDRESS: "REDELIVERY",
  HOLD_FOR_CUSTOMER: "AWAITING_CUSTOMER",
  TERMINATE: "CANCELLED",
};

export const isRedeliveryDecision = (decision: string): boolean =>
  (FAILURE_REDELIVERY_DECISIONS as readonly string[]).includes(decision);

type DecidableCase = Pick<
  DeliveryFailureCase,
  "status" | "legacy" | "allowedDecisions" | "goodsBack" | "nextBatches"
>;

/**
 * Quyết định chọn được trong hộp thoại với nhóm lỗi đang chọn (docs 17 §4.15 bước 64):
 * - chỉ những gì BE cho (`allowedDecisions`) và trạng thái ca có cạnh tới;
 * - do bên bán → chỉ 1 / 2 / 3 (giữ hàng, chấm dứt chỉ do khách — LTM 2005 Đ50, Đ56);
 * - giao lại / giữ hàng chỉ khi hàng hoàn đã nhập kho (`goodsBack`, GT-8) — trước đó chỉ chấm dứt;
 * - giao kèm đợt sau chỉ khi còn đợt sau giao kèm được (BR-42).
 */
export function decisionsFor(
  failure: DecidableCase,
  faultGroup: FailureFaultGroup | "",
): FailureDecision[] {
  const edges = FAILURE_CASE_TRANSITIONS[failure.status];
  return failure.allowedDecisions.filter((decision) => {
    if (!edges.includes(DECISION_TARGET[decision])) return false;
    const customerOnly = (FAILURE_CUSTOMER_ONLY_DECISIONS as readonly string[]).includes(decision);
    if (faultGroup === "SELLER" && customerOnly) return false;
    if (decision !== "TERMINATE" && !failure.goodsBack) return false;
    if (decision === "REDELIVER_WITH_NEXT_BATCH" && failure.nextBatches.length === 0) return false;
    return true;
  });
}

/** Quyết định đang hiệu lực (mới nhất, chưa rút). */
export function activeDecision(
  decisions: readonly FailureDecisionEntry[],
): FailureDecisionEntry | null {
  return [...decisions].reverse().find((entry) => entry.withdrawnAt === null) ?? null;
}

/**
 * GT-44 (hợp đồng API P8 §L2): rút quyết định giao lại có phí > 0 thì khoản phí của nó bị huỷ — số phí (net, thuế) để báo
 * trước trong hộp thoại rút; null = quyết định không có phí (không có gì bị huỷ).
 */
export function withdrawnFee(
  entry: Pick<FailureDecisionEntry, "redeliveryFee" | "redeliveryFeeTax">,
): { fee: number; tax: number | null } | null {
  if (entry.redeliveryFee === null || entry.redeliveryFee <= 0) return null;
  return { fee: entry.redeliveryFee, tax: entry.redeliveryFeeTax };
}

export type FailureCaseAction = "decide" | "withdraw";

/**
 * Nút trên một ca P7: "Ghi quyết định" khi còn quyết định nào ghi được (với nhóm lỗi bất kỳ); "Rút quyết định" khi ca
 * đang giao lại theo quyết định 1 / 2 / 3 chưa release (bước 67). Cùng quyền quyết giao lại hiện có
 * (`sales-order-holds:UPDATE`). Mọi Sale quyết được — BE ghi "làm hộ" (BR-32). UI-only — Backend phải re-check.
 */
export function allowedFailureCaseActions(
  failure: DecidableCase & Pick<DeliveryFailureCase, "decisions" | "releasedAt">,
  can: (code: PermissionCode) => boolean,
): FailureCaseAction[] {
  if (failure.legacy || !can(ORDER_PERMISSIONS.hold)) return [];
  const actions: FailureCaseAction[] = [];
  const anyGroup = decisionsFor(failure, "CUSTOMER");
  if (anyGroup.length > 0) actions.push("decide");
  const active = activeDecision(failure.decisions);
  if (
    failure.status === "REDELIVERY" &&
    FAILURE_CASE_TRANSITIONS.REDELIVERY.includes("OPEN") &&
    active !== null &&
    isRedeliveryDecision(active.decision) &&
    !failure.releasedAt
  ) {
    actions.push("withdraw");
  }
  return actions;
}
