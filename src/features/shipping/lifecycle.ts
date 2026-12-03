/**
 * Shipping — action-gating chuyến xe (feature-architecture §6).
 *
 * Bảng `LOAD_TRANSITIONS` (lib/domain, BE `LoadStatus`). Mọi chuyến là MỘT XE của kế hoạch xếp xe (giao nguyên chuyến,
 * docs 09 BR-08). SPEC 04/12/2026: không còn "Bắt đầu xếp xe", quét ghi, dỡ kiện, huỷ có kiểm soát. Mỗi endpoint gate bằng
 * một mã quyền (BE `@RequiresPermission`): đặt xe, huỷ đặt xe, nhập mã vận đơn / tài xế, in bộ chứng từ, xác nhận bàn giao,
 * gỡ lô khỏi xe = `fulfillment-dispatch:UPDATE`; SỬA mã vận đơn sau khi chuyến rời kho cần thêm
 * `fulfillment-waybill-corrections:UPDATE` (BR-24); ghi mốc hành trình `fulfillment-tracking-milestones:UPDATE` (BR-36).
 * UI-only — Backend phải re-check (trạng thái chuyến, quyền + phạm vi kho).
 */

import {
  FULFILLMENT_DELIVERY_OUTCOME_PERMISSIONS,
  FULFILLMENT_DISPATCH_PERMISSIONS,
  FULFILLMENT_TRACKING_MILESTONE_PERMISSIONS,
  FULFILLMENT_WAYBILL_CORRECTION_PERMISSIONS,
  LOAD_STATUS,
  UI_LABELS,
} from "@/constants";
import { LOAD_TRANSITIONS } from "@/lib/domain/lifecycle";

import { remainingMilestones } from "./ftl-selectors";
import { handoverBlockers } from "./handover-gate";
import { packBlockers } from "./handover-pack";

import type { LoadStatus } from "@/constants";
import type { PermissionCode } from "@/lib/auth";
import type { Load, LoadApiStatus } from "./types";

const D = UI_LABELS.shipping.load.disabledReason;

/** Người đang đăng nhập: mã quyền (`/identity/me/permissions`). */
export interface ShippingActor {
  can: (code: PermissionCode) => boolean;
}

export type LoadActionCode =
  | "handover"
  | "printPack"
  | "removeShipments"
  | "book"
  | "cancelBooking"
  | "recordDriver"
  | "recordWaybill"
  | "correctWaybill"
  | "recordMilestone"
  | "recordOutcome";

interface LoadAction {
  readonly code: LoadActionCode;
  /** Mã quyền BE bảo vệ endpoint (`@RequiresPermission`). */
  readonly permission: PermissionCode;
  /** Mã quyền thêm mà dịch vụ BE kiểm riêng (sửa mã vận đơn sau khi rời kho, ghi kết quả giao). */
  readonly alsoPermission?: PermissionCode;
  readonly fromStatuses: readonly LoadApiStatus[];
  readonly targetStatus?: LoadStatus;
}

const { PLANNED, VEHICLE_BOOKED, LOADING, DISPATCHED } = LOAD_STATUS;
const UPDATE = FULFILLMENT_DISPATCH_PERMISSIONS.update;

export const LOAD_ACTIONS: readonly LoadAction[] = [
  // Bộ chứng từ + xác nhận bàn giao: xe đã đặt (LOADING chỉ ở chuyến cũ lúc triển khai — BE chấp nhận, SPEC §4.3)
  { code: "printPack", permission: UPDATE, fromStatuses: [VEHICLE_BOOKED, LOADING] },
  {
    code: "handover",
    permission: UPDATE,
    fromStatuses: [VEHICLE_BOOKED, LOADING],
    targetStatus: DISPATCHED,
  },
  // "Gỡ lô khỏi xe" (BR-40): chỉ xe đã đặt, trước bàn giao
  { code: "removeShipments", permission: UPDATE, fromStatuses: [VEHICLE_BOOKED] },
  // Đặt xe (đặt lại khi còn VEHICLE_BOOKED = thay thông tin), huỷ đặt xe (về PLANNED, chỉ trước bàn giao)
  { code: "book", permission: UPDATE, fromStatuses: [PLANNED, VEHICLE_BOOKED] },
  {
    code: "cancelBooking",
    permission: UPDATE,
    fromStatuses: [VEHICLE_BOOKED],
    targetStatus: PLANNED,
  },
  // WF4-DRIVER (BE PR #316): nhập tên tài xế của xe đã đặt, cùng mã quyền với đặt xe
  { code: "recordDriver", permission: UPDATE, fromStatuses: [VEHICLE_BOOKED, LOADING] },
  // Mã vận đơn (docs 09 §4.4): chỉ điền cho chuyến đã đặt xe, chưa huỷ; sau khi rời kho chỉ quản lý kho SỬA, kèm lý do (BR-24)
  { code: "recordWaybill", permission: UPDATE, fromStatuses: [VEHICLE_BOOKED, LOADING] },
  {
    code: "correctWaybill",
    permission: UPDATE,
    alsoPermission: FULFILLMENT_WAYBILL_CORRECTION_PERMISSIONS.update,
    fromStatuses: [DISPATCHED],
  },
  // Docs 09 §4.5, BR-36 (BE #569): Quản lý kho ghi mốc hành trình khi hãng báo lại — chỉ chuyến đã rời kho, mỗi loại mốc một
  // lần (chỉ ghi thêm, không sửa / xoá); quyền riêng `fulfillment-tracking-milestones:UPDATE`. Backend phải re-check (BR-36).
  {
    code: "recordMilestone",
    permission: FULFILLMENT_TRACKING_MILESTONE_PERMISSIONS.update,
    fromStatuses: [DISPATCHED],
  },
  // Ghi kết quả giao từng lô (ở trang lô giao): UPDATE + APPROVE (shipment-lifecycle `canRecord`); từ chuyến chỉ là lối tắt.
  {
    code: "recordOutcome",
    permission: FULFILLMENT_DELIVERY_OUTCOME_PERMISSIONS.update,
    alsoPermission: FULFILLMENT_DELIVERY_OUTCOME_PERMISSIONS.approve,
    fromStatuses: [DISPATCHED],
  },
];

type GateOptional =
  | "carrierId"
  | "handoverWarnings"
  | "trackingMilestones"
  | "documentPack"
  | "missingForPack"
  | "shipments"
  | "driverName"
  | "vehiclePlate"
  | "waybillNo";
export type LoadGateState = Pick<Load, "status" | "shipmentCount"> &
  Partial<Pick<Load, GateOptional>>;

export interface AllowedLoadAction {
  action: LoadAction;
  disabledReason?: string;
}

function transitionAllowed(status: LoadApiStatus, target: LoadStatus | undefined): boolean {
  if (!target) return true;
  return status !== "UNKNOWN" && LOAD_TRANSITIONS[status].includes(target);
}

/** Điều kiện riêng của từng thao tác ngoài trạng thái + quyền. */
function loadAllows(action: LoadAction, load: LoadGateState): boolean {
  switch (action.code) {
    // Mã vận đơn nhập tay: cần đã có hãng (BR-23)
    case "recordWaybill":
    case "correctWaybill":
      return !!load.carrierId;
    // Mỗi loại mốc tối đa một lần mỗi chuyến (BR-36): ghi đủ hai mốc thì không còn việc
    case "recordMilestone":
      return remainingMilestones(load).length > 0;
    default:
      return true;
  }
}

export function allowedLoadActions(
  load: LoadGateState,
  actor: ShippingActor,
): readonly AllowedLoadAction[] {
  return LOAD_ACTIONS.filter(
    (action) =>
      action.fromStatuses.includes(load.status) &&
      transitionAllowed(load.status, action.targetStatus) &&
      actor.can(action.permission) &&
      (!action.alsoPermission || actor.can(action.alsoPermission)) &&
      loadAllows(action, load),
  ).map((action) => {
    if (action.code === "printPack") {
      // SPEC §4.3: BE từ chối in khi thiếu tài xế / biển số / mã vận đơn / còn thùng cần in lại nhãn — nói trước
      return packBlockers(load).length > 0
        ? { action, disabledReason: D.missingForPack }
        : { action };
    }
    if (action.code !== "handover") return { action };
    const reason = handoverDisabledReason(load);
    return reason ? { action, disabledReason: reason } : { action };
  });
}

/** Vì sao nút "Xác nhận bàn giao" khoá (BR-18: tất cả hoặc không) — `undefined` = mở được. */
function handoverDisabledReason(load: LoadGateState): string | undefined {
  const blockers = handoverBlockers(load);
  if (blockers.length === 0) return undefined;
  const first = blockers[0];
  if (first?.kind === "empty") return D.empty;
  if (first?.kind === "documents") return D.packNotPrinted;
  if (first?.kind === "documentsOutdated") return D.packOutdated;
  if (first?.kind === "order") return D.ordersBlocked;
  return D.missingForPack;
}

export function hasLoadAction(
  actions: readonly AllowedLoadAction[],
  code: LoadActionCode,
): AllowedLoadAction | undefined {
  return actions.find(({ action }) => action.code === code);
}
