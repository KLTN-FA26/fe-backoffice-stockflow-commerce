/**
 * Trạm kiểm thùng & dán nhãn giao hàng — action-gating (feature-architecture §6).
 *
 * Bảng chuyển trạng thái phiên (`PACK_TRANSITIONS`) và thùng (`CARTON_TRANSITIONS`) nằm ở `lib/domain/lifecycle.ts`
 * (docs 08 §5.1, §5.2). Mỗi endpoint gate bằng MỘT mã quyền (BE `@RequiresPermission`), không đọc tên vai trò:
 * - xem hàng chờ / phiên: `fulfillment-packages:READ`;
 * - bắt đầu, dán nhãn, in lại, loại thùng, "Đã kiểm thùng": `fulfillment-packing:UPDATE`; người khác ngoài người
 *   bắt đầu phiên bị `PACKING_TAKEN` trừ người có `fulfillment-packing:APPROVE` (quản lý kho, docs 08 BR-06);
 * - "Tạo / In / Xem / Tải / Tạo lại nhãn thùng" (BE `print-set`): `fulfillment-packing:UPDATE`, KHÔNG kiểm người bắt
 *   đầu — ai làm ở trạm cũng in được; in lại không giới hạn, cả sau "Đã kiểm thùng" và sau bàn giao (anh chốt 05/12/2026);
 * - "Thử quét" (BE-1, chỉ đọc): `fulfillment-packages:READ`;
 * - in PDF nhãn: `fulfillment-packing:READ`;
 * - in lại nhãn LPN của thùng (nhãn nhập kho rách / mất, docs 08 §6, 03 §4.1 bước 4): `inventory-stock-packages:CREATE`
 *   (BE StockPackageController `POST /inventory/stock-packages/labels`) — thùng đã lấy cho đơn, chưa bàn giao.
 * UI-only — Backend phải re-check (CartonCheckController, CartonCheckService, CartonCheck).
 */

import {
  CARTON_STATUS,
  FULFILLMENT_PACKAGE_PERMISSIONS,
  FULFILLMENT_PACKING_ASSIGNMENT_PERMISSIONS,
  FULFILLMENT_PACKING_PERMISSIONS,
  PACK_STATUS,
  STOCK_PACKAGE_PERMISSIONS,
} from "@/constants";
import { CARTON_TRANSITIONS, canTransition } from "@/lib/domain/lifecycle";

import { isLiveCarton } from "./carton-check-selectors";

import type { FulfillmentActor } from "./lifecycle";
import type { Carton, CartonCheckSession } from "./carton-check-types";

const PACKING = FULFILLMENT_PACKING_PERMISSIONS;
/** Shipment còn ở kho (chưa rời): thùng vẫn in lại nhãn được (BE: "until the carton leaves"). */
const READY_SHIPMENT = "READY_TO_DISPATCH";

export interface CartonCheckAccess {
  /** Quyền xem phiên (packages:READ). */
  canRead: boolean;
  /** Có quyền thao tác kiểm thùng nói chung (packing:UPDATE). */
  canPack: boolean;
  /** Làm thay / tiếp quản phiên của người khác (packing:APPROVE — quản lý kho). */
  canTakeOver: boolean;
  /** Chính người này đã bắt đầu phiên. */
  isOwner: boolean;
  /** Bắt đầu kiểm: phiên còn Pending. */
  canStart: boolean;
  /** Dán nhãn, loại thùng, "Đã kiểm thùng": phiên In Progress và là người bắt đầu hoặc quản lý kho. */
  canWork: boolean;
  /**
   * Tạo / in / xem / tải nhãn thùng: có `packing:UPDATE`, phiên In Progress — hoặc Completed còn thùng có nhãn (in lại sau
   * "Đã kiểm thùng", cả sau bàn giao — anh chốt 05/12/2026). Không cần là người bắt đầu (BE `print-set` không kiểm chủ).
   * UI-only — Backend phải re-check.
   */
  canPrintSet: boolean;
  /** "Thử quét": chỉ đọc, cần `packages:READ`; phiên chưa bắt đầu / đã huỷ chưa có gì để thử. */
  canTryScan: boolean;
  /** In lại nhãn: phiên In Progress hoặc Completed, và là người bắt đầu hoặc quản lý kho (chỉ in, không quét lại). */
  canReprint: boolean;
  /** Giao phiên đang làm cho nhân viên kho khác (packing-assignment:UPDATE — quản lý kho, docs 08 BR-12). */
  canHandOver: boolean;
  /** Đang có người khác kiểm và người này không có quyền tiếp quản → chỉ xem (BE `PACKING_TAKEN`). */
  takenByOther: boolean;
  /** Quản lý kho thao tác trong phiên của người khác. */
  managerAssist: boolean;
  /** In PDF nhãn giao hàng (packing:READ). */
  canPrint: boolean;
  /** In lại nhãn LPN của thùng (inventory-stock-packages:CREATE — nhân viên kho, quản lý kho). */
  canReprintLpn: boolean;
  /**
   * Đơn đang treo (WF4-K2, docs 08 §6): vẫn bắt đầu, in lại, loại thùng hỏng; chỉ phát nhãn / in bộ mẫu in và "Đã kiểm thùng"
   * bị chặn (BE `PACK_ORDER_ON_HOLD`) tới khi Sale gỡ treo. UI-only — Backend phải re-check.
   */
  held: boolean;
}

export function cartonCheckAccess(
  session: Pick<
    CartonCheckSession,
    "status" | "startedBy" | "holdReason" | "cartons" | "shipments"
  >,
  actor: FulfillmentActor,
): CartonCheckAccess {
  const canRead = actor.can(FULFILLMENT_PACKAGE_PERMISSIONS.read);
  const canPack = actor.can(PACKING.update);
  const canTakeOver = actor.can(PACKING.approve);
  const isOwner = actor.userId !== null && session.startedBy === actor.userId;
  const inProgress = session.status === PACK_STATUS.IN_PROGRESS;
  const mayAct = isOwner || canTakeOver;
  return {
    canRead,
    canPack,
    canTakeOver,
    isOwner,
    canStart: canPack && session.status === PACK_STATUS.PENDING,
    canWork: canPack && inProgress && mayAct,
    canPrintSet:
      canPack &&
      (inProgress ||
        (session.status === PACK_STATUS.COMPLETED && printableCartons(session).length > 0)),
    canTryScan: canRead && (inProgress || session.status === PACK_STATUS.COMPLETED),
    canReprint: canPack && (inProgress || session.status === PACK_STATUS.COMPLETED) && mayAct,
    canHandOver: inProgress && actor.can(FULFILLMENT_PACKING_ASSIGNMENT_PERMISSIONS.update),
    takenByOther: canPack && inProgress && !isOwner && !canTakeOver,
    managerAssist: canPack && inProgress && canTakeOver && !isOwner && !!session.startedBy,
    canPrint: actor.can(PACKING.read),
    canReprintLpn: actor.can(STOCK_PACKAGE_PERMISSIONS.create),
    held: !!session.holdReason,
  };
}

/** Thao tác khả dụng trên MỘT thùng — gộp trạng thái thùng, bảng chuyển trạng thái và quyền. */
export interface CartonActions {
  /** In PDF nhãn của thùng đã có nhãn. */
  print: boolean;
  /** In lại nhãn (nhãn cũ vô hiệu; thùng "Cần in lại nhãn" tới khi in nhãn mới). */
  reprint: boolean;
  /** Loại thùng hư hỏng (chưa thuộc shipment). */
  remove: boolean;
  /** In lại nhãn LPN (nhãn nhập kho) của thùng còn ở kho: chưa bị loại, chưa vào shipment đã bàn giao. */
  reprintLpn: boolean;
}

const NONE: CartonActions = {
  print: false,
  reprint: false,
  remove: false,
  reprintLpn: false,
};

/** Thùng đã có nhãn (đã phát nhãn v1 trở lên) — SPEC 02/12 §3: `labelVersion > 0`. */
export const hasLabel = (carton: Pick<Carton, "labelVersion">): boolean => carton.labelVersion > 0;

export function cartonActions(
  carton: Carton,
  session: Pick<CartonCheckSession, "shipments">,
  access: CartonCheckAccess,
): CartonActions {
  if (carton.status === "Unknown" || carton.status === CARTON_STATUS.REMOVED) return NONE;
  const shipment = carton.shipmentId
    ? session.shipments.find((candidate) => candidate.shipmentId === carton.shipmentId)
    : undefined;
  // Thùng đã vào shipment: loại khỏi đơn chỉ qua shipment (BE `PACKAGE_SHIPPED`)
  const inShipment = !!carton.shipmentId;
  return {
    // Thùng đã bàn giao thì không in nhãn nữa (anh chốt 05/12/2026: in tới khi bàn giao)
    print: access.canPrint && hasLabel(carton) && (!shipment || shipment.status === READY_SHIPMENT),
    // Mục 6: in lại cho mọi thùng đã có nhãn, chưa loại (SPEC §1.3); trước đây chỉ thùng đã dán nhãn
    reprint:
      access.canReprint && hasLabel(carton) && (!shipment || shipment.status === READY_SHIPMENT),
    remove:
      access.canWork &&
      !inShipment &&
      canTransition(CARTON_TRANSITIONS, carton.status, CARTON_STATUS.REMOVED),
    // Docs 03 §4.1 bước 4: thùng đã lấy cho đơn vẫn in lại nhãn LPN khi nhãn rách / mất; thùng đã bàn giao thì không
    // (BE 409 INVALID_STOCK_PACKAGE_TRANSITION). UI-only — Backend phải re-check (StockPackageLabels).
    reprintLpn: access.canReprintLpn && (!inShipment || shipment?.status === READY_SHIPMENT),
  };
}

/**
 * Thùng chưa loại mà chưa có nhãn — thùng nhận thêm sau lúc bắt đầu phiên; nút "In nhãn thùng mới (n)" phát nhãn cho
 * đúng các thùng này (SPEC §1.1, `labelsToPrint`).
 */
export function cartonsWithoutLabel(session: Pick<CartonCheckSession, "cartons">): Carton[] {
  return session.cartons.filter((carton) => isLiveCarton(carton) && !hasLabel(carton));
}

/** Cách gọi một thùng ở cột trạng thái (SPEC 04/12 §6.1). `null` = thùng đã loại / trạng thái lạ: dùng trạng thái chung. */
export type CartonPhase = "toCheck" | "checked" | "needsPrint" | "needsReprint";

/**
 * Chữ trạng thái của thùng cho người kiểm: Chưa kiểm / Đã kiểm / Cần in nhãn (nhãn đầu tiên chưa in lần nào) / Cần in lại
 * nhãn (BE-1, 04/12/2026; "Đã loại" là trạng thái chung của thùng loại). Không quét nên không còn "Đã quét LPN"; thùng chưa qua "Đã kiểm thùng" (To Check, hoặc Checked
 * của bản cũ — chỉ còn trong lịch sử) là "Chưa kiểm"; Labeled là "Đã kiểm".
 */
export function cartonPhase(carton: Carton): CartonPhase | null {
  if (carton.status === CARTON_STATUS.REMOVED || carton.status === "Unknown") return null;
  if (carton.needsReprint)
    return carton.labelVersion > 1 || carton.labelPrintedAt ? "needsReprint" : "needsPrint";
  return carton.status === CARTON_STATUS.LABELED ? "checked" : "toCheck";
}

/**
 * Thùng đã có nhãn, chưa loại, chưa bàn giao — chưa vào shipment, hoặc trong shipment còn chờ xuất (`READY_TO_DISPATCH`):
 * thứ `shipping-labels` (không chọn thùng) và `print-set` in (BE `chosenForPrint` / `CartonCheck.printSet`,
 * LC-INALL2; anh chốt 05/12/2026: in được tới khi bàn giao, sau bàn giao không in nữa).
 */
export function printableCartons(
  session: Pick<CartonCheckSession, "cartons" | "shipments">,
): Carton[] {
  const waiting = new Set(
    session.shipments
      .filter((shipment) => shipment.status === READY_SHIPMENT)
      .map((shipment) => shipment.shipmentId),
  );
  return session.cartons.filter(
    (carton) =>
      isLiveCarton(carton) &&
      hasLabel(carton) &&
      (!carton.shipmentId || waiting.has(carton.shipmentId)),
  );
}

/**
 * Mọi thùng có nhãn của phiên đã bàn giao (không còn thùng nào để in): nút in / xem / tải tắt kèm "Đơn đã giao cho khách"
 * (anh chốt 05/12/2026; BE trả 409 `LABEL_NOT_PRINTED` nếu vẫn gọi).
 */
export function allHandedOver(session: Pick<CartonCheckSession, "cartons" | "shipments">): boolean {
  return (
    session.cartons.some((carton) => isLiveCarton(carton) && hasLabel(carton)) &&
    printableCartons(session).length === 0
  );
}

/**
 * Bước của nhãn thùng (bộ nhãn: chỉ nhãn dán thùng) ở góc phải trên (anh chốt 05/12/2026): `create` chưa tạo → `print` đã
 * tạo, in / xem / tải bao nhiêu lần cũng được → `recreate` đã cũ — có thùng thêm, bị loại, hoặc nhãn in lại lên phiên bản
 * mới sau lần in gần nhất (BE `printSetStale`) → `done` đã "Đã kiểm thùng". `null`: phiên chưa bắt đầu / đã huỷ.
 */
export type PrintSetStep = "create" | "print" | "recreate" | "done";

export function printSetStep(
  session: Pick<CartonCheckSession, "status" | "printSet" | "printSetStale">,
): PrintSetStep | null {
  if (session.status === PACK_STATUS.COMPLETED) return "done";
  if (session.status !== PACK_STATUS.IN_PROGRESS) return null;
  if (!session.printSet) return "create";
  return session.printSetStale ? "recreate" : "print";
}

/** Thao tác của nút chia ở góc phải trên (cùng chỗ, cùng kiểu với "Biên bản bàn giao" của trang chuyến). */
export type StationAction =
  | "start"
  | "createSet"
  | "printSet"
  | "viewSet"
  | "downloadSet"
  | "recreateSet"
  | "printLabels"
  | "printHistory"
  | "openShipment"
  | "handOver"
  | "openPicking";

/** Quyền / điều kiện ngoài phiên mà màn trạm biết (đọc mã quyền ở chỗ dựng, không đọc tên vai trò). */
export interface StationContext {
  /** Lấy hàng chưa xong (task) → chưa bắt đầu được. */
  waitingPick: boolean;
  /** `fulfillment-load-plans:CREATE`. */
  canPlanLoad: boolean;
  /** Mở được trang đơn (quyền xem đơn). */
  canOpenOrder: boolean;
  /** `fulfillment-shipments:READ`. */
  canOpenShipment: boolean;
  /** `fulfillment-pick-lists:VIEW_PAGE`. */
  canOpenPicking: boolean;
}

export interface StationActions {
  /** Nút chính của nút chia; `null` = không có (chỉ còn danh sách ▾, hoặc không gì cả). */
  primary: StationAction | null;
  /** Các mục của nút ▾ dính liền, theo thứ tự hiện. */
  menu: StationAction[];
  /** "Tạo lại nhãn thùng" trong ▾ có hiện nhưng tắt (chưa cũ). */
  recreateDisabled: boolean;
  /** Lô giao còn chờ xuất mới nhất — đích của "Lập kế hoạch xếp xe" và "Mở lô giao …". */
  readyShipment: CartonCheckSession["shipments"][number] | null;
  /** Nút riêng "→ Lập kế hoạch xếp xe" (việc kế tiếp sau "Đã kiểm thùng", lô giao vừa tạo còn chờ xuất). */
  planLoad: boolean;
  /** Nút riêng (thường) "← Về đơn SO-…". */
  backToOrder: boolean;
  /** Đã bàn giao hết: các việc in / xem / tải hiện nhưng tắt, kèm "Đơn đã giao cho khách". */
  handedOver: boolean;
}

/**
 * Nút ở góc phải trên của trạm kiểm thùng (anh chốt 05/12/2026; quy tắc nút chia 04/12/2026: một nút chính + ▾). Nút chia
 * chỉ chứa việc in / xem / tải PDF; "← Về đơn" và "→ Lập kế hoạch xếp xe" là nút riêng.
 * - Pending: "Bắt đầu kiểm thùng".
 * - Chưa tạo: "＋ Tạo nhãn thùng".
 * - Đã tạo (đang kiểm, hoặc đã "Đã kiểm thùng"): "In nhãn thùng"; ▾ Xem / Tải nhãn thùng, in nhãn các thùng đã có
 *   nhãn, Lịch sử in, "Tạo lại nhãn thùng" (đang kiểm: tắt tới khi cũ). Bàn giao hết thì
 *   các việc in / xem / tải tắt kèm "Đơn đã giao cho khách" (`handedOver`).
 * - Đã cũ (đang kiểm): "↻ Tạo lại nhãn thùng".
 * Mở lô giao, Giao phiên cho người khác và Mở phiếu lấy hàng ở cuối ▾. "Đã kiểm thùng" là nút riêng. UI-only — Backend phải
 * re-check (BE `print-set`, `packing-completion`, `@RequiresPermission`).
 */
export function stationActions(
  session: CartonCheckSession,
  access: CartonCheckAccess,
  context: StationContext,
): StationActions {
  const step = printSetStep(session);
  const readyShipment =
    [...session.shipments].reverse().find((shipment) => shipment.status === READY_SHIPMENT) ?? null;
  const handedOver = allHandedOver(session);
  const labelled =
    access.canPrint && session.cartons.some((carton) => isLiveCarton(carton) && hasLabel(carton));
  const history = session.printSetHistory.length > 0;
  const sheets: StationAction[] = [
    ...(labelled ? (["printLabels"] as const) : []),
    ...(history ? (["printHistory"] as const) : []),
  ];
  const tail: StationAction[] = [
    ...(context.canOpenShipment && readyShipment ? (["openShipment"] as const) : []),
    ...(access.canHandOver ? (["handOver"] as const) : []),
    ...(context.canOpenPicking ? (["openPicking"] as const) : []),
  ];
  const base = {
    recreateDisabled: false,
    readyShipment,
    planLoad: step === "done" && context.canPlanLoad && !!readyShipment && !!session.warehouseId,
    backToOrder: step !== null && context.canOpenOrder,
    handedOver,
  };

  if (step === null) {
    const primary = access.canStart && !context.waitingPick ? "start" : null;
    return { ...base, primary, menu: [...sheets, ...tail] };
  }
  // Đã kiểm xong và bàn giao hết: vẫn hiện nút in (tắt) cho người có quyền in, để thấy vì sao không in được
  const mayPrint = access.canPrintSet || (step === "done" && handedOver && access.canPack);
  if (!mayPrint) return { ...base, primary: null, menu: [...sheets, ...tail] };
  if (step === "create") return { ...base, primary: "createSet", menu: [...sheets, ...tail] };
  if (step === "recreate") return { ...base, primary: "recreateSet", menu: [...sheets, ...tail] };
  return {
    ...base,
    primary: "printSet",
    menu: [
      "viewSet",
      "downloadSet",
      ...sheets,
      ...(step === "print" ? (["recreateSet"] as const) : []),
      ...tail,
    ],
    recreateDisabled: true,
  };
}
