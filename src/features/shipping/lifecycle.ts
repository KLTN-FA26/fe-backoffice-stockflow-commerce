/**
 * Shipping — action-gating chuyến xe (feature-architecture §6).
 *
 * Bảng `LOAD_TRANSITIONS` (lib/domain, BE `LoadStatus`). Mọi chuyến là MỘT XE của kế hoạch xếp xe (giao nguyên chuyến,
 * docs 09 BR-08). XR-2 (10/12/2026): phân xe & tài xế của kho thay đặt xe thuê ngoài; không còn mã vận đơn. Mỗi endpoint gate
 * bằng một mã quyền (BE `@RequiresPermission`): phân xe, đổi xe / tài xế, bỏ phân xe, in bộ chứng từ, xác nhận bàn giao, gỡ lô
 * khỏi xe = `fulfillment-dispatch:UPDATE` (quyền đang gác đặt xe cũ — hợp đồng P2); nhập thay mốc hành trình
 * `fulfillment-tracking-milestones:UPDATE` (GT-16, hợp đồng P4).
 * UI-only — Backend phải re-check (trạng thái chuyến, quyền + phạm vi kho).
 */

import {
  FULFILLMENT_DELIVERY_OUTCOME_PERMISSIONS,
  FULFILLMENT_DISPATCH_PERMISSIONS,
  FULFILLMENT_TRACKING_MILESTONE_PERMISSIONS,
  LOAD_STATUS,
  UI_LABELS,
} from "@/constants";
import { LOAD_TRANSITIONS } from "@/lib/domain/lifecycle";

import { handoverBlockers } from "./handover-gate";
import { packBlockers } from "./handover-pack";
import { journeyChoices } from "./journey";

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
  | "viewPack"
  | "removeShipments"
  | "assign"
  | "reassign"
  | "unassign"
  | "recordMilestone"
  | "recordIncident"
  | "recordOutcome";

interface LoadAction {
  readonly code: LoadActionCode;
  /** Mã quyền BE bảo vệ endpoint (`@RequiresPermission`). */
  readonly permission: PermissionCode;
  /** Mã quyền thêm mà dịch vụ BE kiểm riêng (ghi kết quả giao). */
  readonly alsoPermission?: PermissionCode;
  readonly fromStatuses: readonly LoadApiStatus[];
  readonly targetStatus?: LoadStatus;
}

const { PLANNED, ASSIGNED, LOADING, DISPATCHED, COMPLETED } = LOAD_STATUS;
const UPDATE = FULFILLMENT_DISPATCH_PERMISSIONS.update;

export const LOAD_ACTIONS: readonly LoadAction[] = [
  // BR-23 / BR-37: in bộ chứng từ + xác nhận bàn giao khi đã phân xe (LOADING chỉ ở chuyến cũ — BE vẫn chấp nhận)
  { code: "printPack", permission: UPDATE, fromStatuses: [ASSIGNED, LOADING] },
  // Xe đã bàn giao / đã về kho: BE vẫn in lại BẢN SAO bộ chứng từ, cùng mã quyền, không kiểm phân xe / nhãn — nên là thao tác
  // riêng, không áp `packBlockers`.
  { code: "viewPack", permission: UPDATE, fromStatuses: [DISPATCHED, COMPLETED] },
  {
    code: "handover",
    permission: UPDATE,
    fromStatuses: [ASSIGNED, LOADING],
    targetStatus: DISPATCHED,
  },
  // "Gỡ lô khỏi xe" (BR-40): chỉ chuyến đã phân xe, trước bàn giao
  { code: "removeShipments", permission: UPDATE, fromStatuses: [ASSIGNED] },
  // BR-49: phân xe & tài xế cho chuyến PLANNED; chuyến ASSIGNED gọi lại cùng endpoint = đổi xe / tài xế (hợp đồng P2)
  { code: "assign", permission: UPDATE, fromStatuses: [PLANNED], targetStatus: ASSIGNED },
  { code: "reassign", permission: UPDATE, fromStatuses: [ASSIGNED] },
  // BR-49: bỏ phân xe (bắt buộc lý do) về PLANNED, chỉ trước bàn giao
  { code: "unassign", permission: UPDATE, fromStatuses: [ASSIGNED], targetStatus: PLANNED },
  // Docs 09 §4.5, GT-16 (hợp đồng P4): Quản lý kho nhập thay mốc hành trình (rời kho / đã tới nơi / về kho) khi tài xế không bấm
  // được trên app — chỉ chuyến đang giao, cùng luật như app (`journey.ts`); quyền riêng `fulfillment-tracking-milestones:UPDATE`.
  // Backend phải re-check (BR-51, BR-55).
  {
    code: "recordMilestone",
    permission: FULFILLMENT_TRACKING_MILESTONE_PERMISSIONS.update,
    fromStatuses: [DISPATCHED],
  },
  // BR-53 (hợp đồng P5 `POST loads/{id}/incidents`): Quản lý kho ghi sự cố vận chuyển rời — chuyến đang giao, hoặc đã về kho
  // (phải có sự cố trước khi ghi giảm thùng mất / hư). ASSUMPTION: hợp đồng chưa nêu trạng thái chuyến — BE quyết, phải re-check.
  {
    code: "recordIncident",
    permission: FULFILLMENT_TRACKING_MILESTONE_PERMISSIONS.update,
    fromStatuses: [DISPATCHED, COMPLETED],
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
  | "handoverWarnings"
  | "trackingMilestones"
  | "documentPack"
  | "missingForPack"
  | "shipments"
  | "driverName"
  | "vehiclePlate";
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
    // Còn mốc nhập thay được lúc này (rời kho → đã tới nơi từng lô → về kho khi không còn lô chờ kết quả, BR-55)
    case "recordMilestone":
      return journeyChoices(load).length > 0;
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
      // BR-23, SPEC §4.3: BE từ chối in khi chưa phân xe / tài xế không còn hợp lệ / còn thùng cần in lại nhãn — nói trước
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

/**
 * Huỷ sự cố / sửa thùng của sự cố (hợp đồng P6 §Sự cố, docs 09 §4.3 bước 10 "sự cố liên quan Quản lý kho huỷ / sửa"): quyền
 * `fulfillment-delivery-outcomes:UPDATE` (như sửa kết quả), sự cố chưa huỷ, chuyến đã rời kho (đang giao / đã về kho). Không nằm
 * trong `LOAD_ACTIONS`: thao tác của từng sự cố, không của chuyến. UI-only — Backend phải re-check (BR-53: thùng thiếu / hư mất
 * sự cố phủ → BE 400 DELIVERY_INCIDENT_REQUIRED).
 */
export function canManageIncident(
  load: Pick<Load, "status">,
  incident: { cancelledAt?: string | null },
  actor: ShippingActor,
): boolean {
  return (
    (load.status === DISPATCHED || load.status === COMPLETED) &&
    !incident.cancelledAt &&
    actor.can(FULFILLMENT_DELIVERY_OUTCOME_PERMISSIONS.update)
  );
}
