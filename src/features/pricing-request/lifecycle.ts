/**
 * Vòng đời yêu cầu xin giá và đổi phương án (HOP-DONG-API 18/12 §2, §3, §5; QUYET-DINH 18/12 bước 2-8). JSX chỉ vẽ mô tả
 * trả về ở đây. BE đã nói người gọi được làm gì (`actions`, §2.2) — FE giao thêm với trạng thái và mã quyền để không bao
 * giờ hiện nút BE không cho. UI-only: Backend phải re-check mọi lệnh.
 */

import {
  COST_SHEET_PERMISSIONS,
  PRICING_REQUEST_PERMISSIONS,
  PRICING_ROUTE_PERMISSIONS,
  QUOTE_PERMISSIONS,
  ROUTE_CHANGE_PERMISSIONS,
} from "@/constants";

import { knownActions } from "./schemas";

import type { PermissionCode } from "@/lib/auth";
import type {
  PricingRequest,
  PricingRequestAction,
  PricingRequestStatus,
  RouteChange,
  RouteChangeStatus,
} from "./types";

type Can = (permission: PermissionCode) => boolean;

/**
 * §2.5-§2.8, §3.2, §4.2, §6.1, §6.3: chuyển tiếp cho phép. Chốt → chờ chọn xưởng & kho → chờ giá vốn → đã có giá → đã lập
 * báo giá; bản sửa (§2.6) thay bản cũ (SUPERSEDED); khoá trùng phương án đã có giá vốn còn hạn nhảy thẳng COSTED; huỷ báo
 * giá chưa gửi trả yêu cầu về COSTED.
 */
export const PRICING_REQUEST_TRANSITIONS = {
  AWAITING_ROUTE: ["AWAITING_COST", "COSTED", "RETURNED", "CANCELLED", "SUPERSEDED"],
  AWAITING_COST: ["AWAITING_COST", "COSTED", "RETURNED", "CANCELLED", "SUPERSEDED"],
  COSTED: ["QUOTED", "CANCELLED", "SUPERSEDED"],
  QUOTED: ["COSTED", "SUPERSEDED"],
  RETURNED: ["CANCELLED", "SUPERSEDED"],
  CANCELLED: [],
  SUPERSEDED: [],
} as const satisfies Record<PricingRequestStatus, readonly PricingRequestStatus[]>;

/** Quote statuses that still let Sale revise the request (§2.6: else withdraw the quote, or use a supplement). */
const REVISABLE_QUOTE_STATUSES = ["DRAFT", "CHANGES_REQUESTED"];

/** Each action: the statuses it belongs to and the permission it needs (§11). */
const ACTION_RULES: Record<
  PricingRequestAction,
  { statuses: readonly PricingRequestStatus[]; permission: PermissionCode }
> = {
  LOCK_ROUTE: { statuses: ["AWAITING_ROUTE"], permission: PRICING_ROUTE_PERMISSIONS.update },
  CORRECT_ROUTE: { statuses: ["AWAITING_COST"], permission: PRICING_ROUTE_PERMISSIONS.update },
  RETURN_ROUTING: { statuses: ["AWAITING_ROUTE"], permission: PRICING_ROUTE_PERMISSIONS.update },
  ENTER_COSTS: { statuses: ["AWAITING_COST"], permission: COST_SHEET_PERMISSIONS.create },
  RETURN_COSTING: { statuses: ["AWAITING_COST"], permission: COST_SHEET_PERMISSIONS.create },
  DRAW_QUOTE: { statuses: ["COSTED"], permission: QUOTE_PERMISSIONS.create },
  REVISE: {
    statuses: ["AWAITING_ROUTE", "AWAITING_COST", "COSTED", "RETURNED", "QUOTED"],
    permission: PRICING_REQUEST_PERMISSIONS.create,
  },
  CANCEL: {
    statuses: ["AWAITING_ROUTE", "AWAITING_COST", "COSTED", "RETURNED"],
    permission: PRICING_REQUEST_PERMISSIONS.update,
  },
  ASK_ROUTE_CHANGE: { statuses: ["COSTED", "QUOTED"], permission: ROUTE_CHANGE_PERMISSIONS.create },
};

type GatedRequest = Pick<PricingRequest, "status" | "actions" | "quote" | "openRouteChange">;

function allowedByState(action: PricingRequestAction, request: GatedRequest): boolean {
  if (!ACTION_RULES[action].statuses.includes(request.status)) return false;
  if (action === "REVISE" && request.status === "QUOTED")
    return REVISABLE_QUOTE_STATUSES.includes(request.quote?.status ?? "");
  // §5: one open change at a time (409 ROUTE_CHANGE_NOT_ALLOWED, reason ALREADY_OPEN)
  if (action === "ASK_ROUTE_CHANGE") return !request.openRouteChange;
  return true;
}

/** What this caller may press now: the BE's `actions`, kept only where status and permission agree. */
export function pricingRequestActions(request: GatedRequest, can: Can): PricingRequestAction[] {
  return knownActions(request.actions).filter(
    (action) => allowedByState(action, request) && can(ACTION_RULES[action].permission),
  );
}

/** Terminal: nothing mutates (testing.md — terminal state has no action). */
export const isTerminal = (status: PricingRequestStatus) =>
  PRICING_REQUEST_TRANSITIONS[status].length === 0;

/** §5: the Coordinator asks, the Accountant costs, the Sales Manager decides when a cost rose; asked may be withdrawn. */
export const ROUTE_CHANGE_TRANSITIONS = {
  REQUESTED: ["AWAITING_APPROVAL", "APPLIED", "WITHDRAWN"],
  AWAITING_APPROVAL: ["APPLIED", "REJECTED", "WITHDRAWN"],
  APPLIED: [],
  REJECTED: [],
  WITHDRAWN: [],
} as const satisfies Record<RouteChangeStatus, readonly RouteChangeStatus[]>;

export type RouteChangeActionId = "cost" | "approve" | "reject" | "withdraw";
export interface RouteChangeAction {
  id: RouteChangeActionId;
  enabled: boolean;
  /** Why it is off — shown beside it. */
  hint?: string;
}

/**
 * `userId` is the caller: the BE refuses an approver who asked or costed the change (403 ROUTE_CHANGE_SAME_PERSON), so
 * the buttons stay visible but off with `samePersonHint`.
 */
export function routeChangeActions(
  change: Pick<RouteChange, "status" | "requestedBy" | "costedBy">,
  can: Can,
  userId: string | null,
  samePersonHint: string,
): RouteChangeAction[] {
  const actions: RouteChangeAction[] = [];
  if (change.status === "REQUESTED" && can(ROUTE_CHANGE_PERMISSIONS.update))
    actions.push({ id: "cost", enabled: true });
  if (change.status === "AWAITING_APPROVAL" && can(ROUTE_CHANGE_PERMISSIONS.approve)) {
    const same = !!userId && (change.requestedBy.id === userId || change.costedBy?.id === userId);
    const hint = same ? samePersonHint : undefined;
    actions.push({ id: "approve", enabled: !same, hint }, { id: "reject", enabled: !same, hint });
  }
  const open = change.status === "REQUESTED" || change.status === "AWAITING_APPROVAL";
  if (open && can(ROUTE_CHANGE_PERMISSIONS.create)) actions.push({ id: "withdraw", enabled: true });
  return actions;
}
