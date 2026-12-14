/**
 * Quyền thao tác trên kế hoạch xếp xe — mã quyền từ `/identity/me/permissions`, không theo tên vai trò.
 * Bảng chuyển trạng thái chép từ docs 09 §5 và `LoadPlan.requireStatus` của BE (PR #161):
 * DRAFT → PLANNED (tính) → CONFIRMED (chốt) → DISPATCHED (PR E, BE tự chuyển); DRAFT/PLANNED/CONFIRMED → CANCELLED;
 * CONFIRMED → PLANNED (mở lại, BR-14); đổi đầu vào đưa PLANNED về DRAFT. UI-only — Backend phải re-check
 * (`fulfillment-load-plans:CREATE` trên POST, `:UPDATE` trên mọi bước sau; BR-13, BR-14, LP-4). Sau khi đã bắt đầu xếp hàng
 * chỉ còn huỷ có kiểm soát (CONFIRMED → CANCELLED, SCRUM-474) bằng `fulfillment-controlled-cancellations:UPDATE`. Kế hoạch
 * từng có xe bị huỷ có kiểm soát (`controlledCancelled`) coi như đã bắt đầu xếp hàng mãi mãi (UNLOAD-REOPEN): không mở
 * lại, không huỷ thường. Xe chưa xếp (PLANNED) khi mọi xe khác đã đi thì được bỏ khỏi kế hoạch (UNLOAD-DROP), cũng bằng
 * mã quyền huỷ có kiểm soát.
 */

import {
  FULFILLMENT_CONTROLLED_CANCELLATION_PERMISSIONS,
  LOAD_PLAN_PERMISSIONS,
  LOAD_PLAN_STATUS,
  LOAD_STATUS,
} from "@/constants";

import type { LoadPlanStatus } from "@/constants";
import type { PermissionCode } from "@/lib/auth";

import type { PlanDetail } from "./plan-types";

export interface LoadPlanActor {
  can: (code: PermissionCode) => boolean;
}

export const LOAD_PLAN_TRANSITIONS = {
  DRAFT: [LOAD_PLAN_STATUS.PLANNED, LOAD_PLAN_STATUS.CANCELLED],
  PLANNED: [LOAD_PLAN_STATUS.DRAFT, LOAD_PLAN_STATUS.CONFIRMED, LOAD_PLAN_STATUS.CANCELLED],
  CONFIRMED: [LOAD_PLAN_STATUS.PLANNED, LOAD_PLAN_STATUS.DISPATCHED, LOAD_PLAN_STATUS.CANCELLED],
  DISPATCHED: [],
  CANCELLED: [],
} as const satisfies Record<LoadPlanStatus, readonly LoadPlanStatus[]>;

export type ConfirmBlock = "noVehicles" | "needsRecalculation" | "unplacedPending";

export interface LoadPlanActions {
  create: boolean;
  calculate: boolean;
  editInputs: boolean;
  recalculateVehicle: boolean;
  /**
   * Gỡ một lô giao khỏi kế hoạch PLANNED (docs 09 §4.2 bước 9; §5.3: Dispatch Staff, `fulfillment-load-plans:UPDATE`):
   * kế hoạch đã chốt thì mở lại trước (BR-14). Backend re-check.
   */
  removeShipment: boolean;
  /** Chỉnh xếp tay `PUT …/placements` (BE `LoadPlan.editPlacements`: chỉ khi PLANNED, và phải còn xe để đặt). */
  editPlacements: boolean;
  acknowledge: boolean;
  confirm: boolean;
  reopen: boolean;
  cancel: boolean;
  /**
   * Huỷ có kiểm soát cả kế hoạch SAU KHI đã bắt đầu xếp hàng (SCRUM-474 UNLOAD-DESIGN, docs 09 BR-14): mã quyền riêng
   * `fulfillment-controlled-cancellations:UPDATE` (quản lý kho), kế hoạch CONFIRMED mà huỷ thường không còn dùng được.
   */
  cancelControlled: boolean;
  /** `vehicleLeft`: đã có xe rời kho → BE 409 LOAD_PLAN_VEHICLE_DISPATCHED, chỉ huỷ được từng xe (điểm 3). */
  cancelControlledBlocked: "vehicleLeft" | null;
  /**
   * `seq` các xe được "Bỏ xe khỏi kế hoạch" (SCRUM-474 UNLOAD-DROP): kế hoạch CONFIRMED, xe còn PLANNED (chưa đặt xe, chưa
   * xếp) và mọi xe khác đang có chuyến đều đã rời kho (ít nhất một). Cùng mã quyền huỷ có kiểm soát; BE re-check, còn từ
   * chối khi xe chở kiện của lô / đơn đã đi trên xe khác (`LOAD_PLAN_VEHICLE_SHARES_ORDER`).
   */
  dropVehicleSeqs: readonly number[];
  /** Vì sao nút chốt đang khoá dù đủ quyền và đúng trạng thái; null = chốt được. */
  confirmBlocked: ConfirmBlock | null;
}

/** Không thao tác nào: trang chỉ xem (đang xem kết quả chưa lưu, XEP-THU). */
export const NO_ACTIONS: LoadPlanActions = {
  create: false,
  calculate: false,
  editInputs: false,
  recalculateVehicle: false,
  removeShipment: false,
  editPlacements: false,
  acknowledge: false,
  confirm: false,
  reopen: false,
  cancel: false,
  cancelControlled: false,
  cancelControlledBlocked: null,
  dropVehicleSeqs: [],
  confirmBlocked: null,
};

/** Chuyến của một xe đã bắt đầu xếp hàng hoặc đã đi: BE không cho mở lại / huỷ nữa (BR-14, `LOAD_PLAN_LOADING_STARTED`). */
const LOADING_LOAD_STATUSES: ReadonlySet<string> = new Set([
  LOAD_STATUS.LOADING,
  LOAD_STATUS.DISPATCHED,
  LOAD_STATUS.COMPLETED,
]);
/** Xe đã rời kho: đã bàn giao hoặc đã về kho (docs 09 §5.2, BR-55). */
const LEFT_LOAD_STATUSES: ReadonlySet<string> = new Set([
  LOAD_STATUS.DISPATCHED,
  LOAD_STATUS.COMPLETED,
]);
/** UNLOAD-REOPEN: từng huỷ có kiểm soát xe nào (hay cả kế hoạch) cũng tính là đã bắt đầu xếp hàng — dù lúc này không xe nào đang xếp. */
const loadingStarted = (plan: PlanDetail): boolean =>
  plan.controlledCancelled ||
  plan.vehicles.some((vehicle) => !!vehicle.load && LOADING_LOAD_STATUSES.has(vehicle.load.status));

/** Có xe đã rời kho (DISPATCHED): không huỷ cả kế hoạch được nữa (UNLOAD-DESIGN điểm 3). */
const vehicleLeft = (plan: PlanDetail): boolean =>
  plan.vehicles.some((vehicle) => !!vehicle.load && LEFT_LOAD_STATUSES.has(vehicle.load.status));

/** UNLOAD-DROP: xe nào bỏ khỏi kế hoạch được (xem `LoadPlanActions.dropVehicleSeqs`). */
function droppableVehicleSeqs(plan: PlanDetail): number[] {
  if (plan.status !== LOAD_PLAN_STATUS.CONFIRMED) return [];
  const live = (vehicle: PlanDetail["vehicles"][number]) =>
    vehicle.load && vehicle.load.status !== LOAD_STATUS.CANCELLED ? vehicle.load : null;
  return plan.vehicles
    .filter((vehicle) => live(vehicle)?.status === LOAD_STATUS.PLANNED)
    .filter((vehicle) => {
      const others = plan.vehicles.filter((v) => v !== vehicle).flatMap((v) => live(v) ?? []);
      return others.length > 0 && others.every((load) => LEFT_LOAD_STATUSES.has(load.status));
    })
    .map((vehicle) => vehicle.seq);
}

const allows = (from: LoadPlanStatus, to: LoadPlanStatus): boolean =>
  (LOAD_PLAN_TRANSITIONS[from] as readonly LoadPlanStatus[]).includes(to);

/**
 * Nút nào hiện cho `plan` (null = màn lập mới). Terminal state không có nút ghi nào; thiếu `:UPDATE` thì chỉ xem.
 */
export function loadPlanActions(plan: PlanDetail | null, actor: LoadPlanActor): LoadPlanActions {
  const create = actor.can(LOAD_PLAN_PERMISSIONS.create);
  if (!plan) return { ...NO_ACTIONS, create };
  // Quyền riêng của quản lý kho, độc lập với `:UPDATE`; chỉ hiện khi huỷ thường bị BR-14 chặn (đã xếp hàng / đã có xe đi).
  // Backend phải re-check (BR-14).
  const cancelControlled =
    actor.can(FULFILLMENT_CONTROLLED_CANCELLATION_PERMISSIONS.update) &&
    plan.status === LOAD_PLAN_STATUS.CONFIRMED &&
    loadingStarted(plan);
  const cancelControlledBlocked = cancelControlled && vehicleLeft(plan) ? "vehicleLeft" : null;
  const dropVehicleSeqs = actor.can(FULFILLMENT_CONTROLLED_CANCELLATION_PERMISSIONS.update)
    ? droppableVehicleSeqs(plan)
    : [];
  const update = actor.can(LOAD_PLAN_PERMISSIONS.update);
  if (!update)
    return { ...NO_ACTIONS, create, cancelControlled, cancelControlledBlocked, dropVehicleSeqs };
  const { status } = plan;
  const planned = status === LOAD_PLAN_STATUS.PLANNED;
  const acknowledged = !!plan.unplacedAcknowledgement;
  const needsRecalc = plan.vehicles.some((vehicle) => vehicle.needsRecalculation);
  let confirmBlocked: LoadPlanActions["confirmBlocked"] = null;
  if (plan.vehicles.length === 0) confirmBlocked = "noVehicles";
  else if (needsRecalc) confirmBlocked = "needsRecalculation";
  else if (plan.unplacedCount > 0 && !acknowledged) confirmBlocked = "unplacedPending";
  return {
    create,
    // calculate / đổi đầu vào: DRAFT hoặc PLANNED (BE `applyCalculation`, `setInputs`)
    calculate: status === LOAD_PLAN_STATUS.DRAFT || planned,
    editInputs: status === LOAD_PLAN_STATUS.DRAFT || planned,
    recalculateVehicle: planned,
    removeShipment: planned && plan.shipments.length > 0,
    editPlacements: planned && plan.vehicles.length > 0,
    acknowledge: planned && plan.unplacedCount > 0 && !acknowledged,
    confirm: planned && allows(status, LOAD_PLAN_STATUS.CONFIRMED),
    reopen:
      status === LOAD_PLAN_STATUS.CONFIRMED &&
      allows(status, LOAD_PLAN_STATUS.PLANNED) &&
      !loadingStarted(plan),
    cancel: allows(status, LOAD_PLAN_STATUS.CANCELLED) && !loadingStarted(plan),
    cancelControlled,
    cancelControlledBlocked,
    dropVehicleSeqs,
    confirmBlocked,
  };
}

/**
 * "Tải PDF" phiếu xếp hàng của xe (docs 09 §4.2 bước 5, §5.3): sơ đồ chỉ chốt khi kế hoạch CONFIRMED (xuất PDF lúc chốt) và
 * còn sau khi DISPATCHED. Kế hoạch PLANNED còn chỉnh tay / tính lại, DRAFT chưa có sơ đồ, CANCELLED không xếp hàng nữa — BE
 * trả 409 `INVALID_LOAD_PLAN_TRANSITION`. Cần `:READ`, quyền của chính trang này. Backend phải re-check.
 */
export const canDownloadLoadingSheet = (plan: Pick<PlanDetail, "status">): boolean =>
  plan.status === LOAD_PLAN_STATUS.CONFIRMED || plan.status === LOAD_PLAN_STATUS.DISPATCHED;
