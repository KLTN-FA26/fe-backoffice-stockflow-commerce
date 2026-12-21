/**
 * Vòng đời yêu cầu xin giá (HOP-DONG-API §2, §3; QUYET-DINH 18/12 bước 2-8, chốt 20/12). JSX chỉ vẽ mô tả
 * trả về ở đây. BE đã nói người gọi được làm gì (`actions`, §2.2) — FE giao thêm với trạng thái và mã quyền để không bao
 * giờ hiện nút BE không cho. UI-only: Backend phải re-check mọi lệnh.
 */

import {
  COST_SHEET_PERMISSIONS,
  PRICING_REQUEST_PERMISSIONS,
  PRICING_ROUTE_PERMISSIONS,
  QUOTE_PERMISSIONS,
} from "@/constants";

import { knownActions } from "./schemas";

import type { PermissionCode } from "@/lib/auth";
import type { PricingRequest, PricingRequestAction, PricingRequestStatus } from "./types";

type Can = (permission: PermissionCode) => boolean;

/**
 * §2.5-§2.8, §3.1, §4.2, §6.1, §6.3: chuyển tiếp cho phép. Chốt → chờ xác nhận đáp ứng → chờ giá vốn → đã có giá → đã
 * lập báo giá; bản sửa (§2.6) thay bản cũ (SUPERSEDED); xác nhận một yêu cầu giống hệt yêu cầu đã có giá vốn còn hạn nhảy
 * thẳng COSTED; huỷ báo giá chưa gửi trả yêu cầu về COSTED.
 */
export const PRICING_REQUEST_TRANSITIONS = {
  AWAITING_ROUTE: ["AWAITING_COST", "COSTED", "RETURNED", "CANCELLED", "SUPERSEDED"],
  AWAITING_COST: ["COSTED", "RETURNED", "CANCELLED", "SUPERSEDED"],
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
  CONFIRM_FEASIBILITY: {
    statuses: ["AWAITING_ROUTE"],
    permission: PRICING_ROUTE_PERMISSIONS.update,
  },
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
};

type GatedRequest = Pick<PricingRequest, "status" | "actions" | "quote">;

function allowedByState(action: PricingRequestAction, request: GatedRequest): boolean {
  if (!ACTION_RULES[action].statuses.includes(request.status)) return false;
  if (action === "REVISE" && request.status === "QUOTED")
    return REVISABLE_QUOTE_STATUSES.includes(request.quote?.status ?? "");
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
