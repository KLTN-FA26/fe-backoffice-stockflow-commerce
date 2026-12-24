/**
 * Mock `PlateSetController` (`/plate-sets`, `/plate-settings`) theo hợp đồng BE: lọc danh sách, chi tiết, sáu thao tác
 * với kiểm version (409 OPTIMISTIC_LOCK) và trạng thái (409 PLATE_SET_STATE_INVALID), cài báo trước 1–365 ngày. Tiền khuôn
 * lấy từ bảng giá (`mock-plate-price-store`); sửa tay cần quyền `sales-plate-prices:UPDATE`.
 * Đăng ký ở chỗ P5 của `mock-routes-quote-round.ts`.
 */

import { PLATE_PRICE_PERMISSIONS } from "@/constants";

import { paginatePage, registerMockRoute } from "./mock-adapter";
import { permissionGuard } from "./mock-permission-guard";
import { mockPlatePrice } from "./mock-plate-price-store";
import { mockPlateSets, mockPlateSetting, nextMockPlateSetId } from "./mock-plate-set-store";
import { mockPrintMethods } from "./mock-print-methods";
import { bodyOf, fail, ok, optimisticLock, pathParams, queryOf, text } from "./mock-route-utils";
import { mockWorkshopOf, mockWorkshopView } from "./mock-workshop-store";

import type { MockPlateSet } from "./mock-plate-set-store";
import type { MockResponseShape } from "./mock-route-utils";
import type { AxiosRequestConfig } from "axios";

const PATH = "/plate-sets";
const today = () => new Date().toISOString().slice(0, 10);

/** BE `PlateUsageQuery.page` `expiringWithinDays`: IN_USE, not expired, keep-until day on or before today + N. */
function expiringWithin(set: MockPlateSet, days: number): boolean {
  if (set.status !== "IN_USE" || set.expired || !set.keepUntil) return false;
  const until = new Date(`${today()}T00:00:00Z`);
  until.setUTCDate(until.getUTCDate() + days);
  return set.keepUntil <= until.toISOString().slice(0, 10);
}
const stateInvalid = (details: Record<string, unknown> = {}) =>
  fail(409, "PLATE_SET_STATE_INVALID", "The plate set's status does not allow this", [], details);
const invalid = (field: string, code: string) =>
  fail(400, "PLATE_SET_INVALID", "Invalid plate set", [{ field, message: field, code }]);

const perRun = (set: MockPlateSet) => set.plateReuse === "PER_RUN";
const fullSetCauses = (set: MockPlateSet) =>
  Array.isArray(set.base?.fullSetCauses) ? set.base.fullSetCauses : [];
/** A remake makes the same plates; a full set all the plates of the set it stood on. */
const platesOfFullSet = (set: MockPlateSet) =>
  mockPlateSets().find((item) => item.id === set.baseSetId)?.plateCount ?? set.plateCount;

/** BE `PlateSetView.remakePrice`: what the remake or the full set would cost now; null when neither may be decided. */
function remakePrice(set: MockPlateSet) {
  const full = fullSetCauses(set).length > 0;
  const remake =
    !perRun(set) &&
    ((set.status === "IN_USE" && set.expired) ||
      (set.status === "RETIRED" && set.retired?.kind !== "REPLACED"));
  if (!full && !remake) return null;
  const plateCount = full ? platesOfFullSet(set) : set.plateCount;
  const unitPrice = mockPlatePrice(set.methodCode);
  return { plateCount, unitPrice, amount: unitPrice === null ? null : unitPrice * plateCount };
}
/** BE `PlateSetView`: kho của xưởng đang giữ đi kèm tên xưởng. */
function view(set: MockPlateSet) {
  const holder = set.holderWorkshopId ? mockWorkshopOf(set.holderWorkshopId) : undefined;
  const warehouse = holder && mockWorkshopView(holder);
  return {
    ...set,
    holderWarehouseId: warehouse?.warehouseId ?? null,
    holderWarehouseName: warehouse?.warehouseName ?? null,
    remakePrice: remakePrice(set),
  };
}
const list = (set: MockPlateSet) => ({ ...view(set), history: null, productionOrders: null });

function locked(config: AxiosRequestConfig): MockPlateSet | MockResponseShape {
  const set = mockPlateSets().find((item) => item.id === pathParams(config).id);
  if (!set) return fail(404, "PLATE_SET_NOT_FOUND", "No plate set");
  if (Number(bodyOf(config).version) !== set.version) return optimisticLock();
  return set;
}

const isSet = (value: MockPlateSet | MockResponseShape): value is MockPlateSet => "skus" in value;

function record(set: MockPlateSet, action: string, entry: Record<string, unknown> = {}) {
  set.version += 1;
  set.history.unshift({ action, byName: "Bạn", at: new Date().toISOString(), ...entry });
}

function born(
  from: MockPlateSet,
  cause: string,
  plateCount: number,
  companyBorne: boolean,
): MockPlateSet {
  const unitPrice = mockPlatePrice(from.methodCode);
  const cost = unitPrice === null ? null : unitPrice * plateCount;
  const child: MockPlateSet = {
    ...from,
    id: nextMockPlateSetId(),
    cause,
    plateCount,
    cost,
    unitPrice,
    companyBorne,
    status: "NOT_MADE",
    expired: false,
    retired: null,
    madeOn: null,
    lastUsedOn: null,
    unitsPrinted: 0,
    extendedUntil: null,
    extendedUnits: null,
    feeState: companyBorne ? "BORNE" : "OWED",
    basedOnSetId: from.id,
    version: 0,
    history: [{ action: "CREATED", costAfter: cost, byName: "Bạn", at: new Date().toISOString() }],
    productionOrders: [],
    base: null,
  };
  mockPlateSets().unshift(child);
  return child;
}

function action(
  tail: string,
  run: (set: MockPlateSet, body: Record<string, unknown>) => MockPlateSet | MockResponseShape,
) {
  registerMockRoute("POST", `${PATH}/:id/${tail}`, (config) => {
    const set = locked(config);
    if (!isSet(set)) return set;
    const result = run(set, bodyOf(config));
    return isSet(result) ? ok(view(result)) : result;
  });
}

export function registerPlateSetMockRoutes(): void {
  // The one mock of `GET /print-methods` (`mock-print-methods.ts`): the print method screens, the workshop's choice and
  // the plate sets' method names (`lib/references/print-method-names`) read the same list.
  registerMockRoute("GET", "/print-methods", (config) =>
    ok(mockPrintMethods(queryOf(config).get("status") ?? undefined)),
  );
  registerMockRoute("GET", "/plate-settings", () => ok(mockPlateSetting()));
  registerMockRoute("PUT", "/plate-settings", (config) => {
    const body = bodyOf(config);
    const setting = mockPlateSetting();
    if (Number(body.version) !== setting.version) return optimisticLock();
    const days = Number(body.expiryNoticeDays);
    if (!Number.isInteger(days) || days < 1 || days > 365)
      return invalid("expiryNoticeDays", "Range");
    setting.expiryNoticeDays = days;
    setting.version += 1;
    return ok(setting);
  });

  registerMockRoute("GET", PATH, (config) => {
    const q = queryOf(config);
    const status = q.get("status");
    const sku = (q.get("sku") ?? "").toLowerCase();
    const holderId = q.get("holderWorkshopId");
    const within = q.get("expiringWithinDays");
    const rows = mockPlateSets()
      .filter((set) =>
        !status
          ? true
          : status === "EXPIRED"
            ? set.status === "IN_USE" && set.expired
            : set.status === status,
      )
      .filter((set) => !sku || set.skus.some((item) => item.sku.toLowerCase().includes(sku)))
      .filter((set) => !holderId || set.holderWorkshopId === holderId)
      .filter((set) => within === null || expiringWithin(set, Number(within)));
    return ok(
      paginatePage(rows.map(list), Number(q.get("page")) || 0, Number(q.get("size")) || 20),
    );
  });

  registerMockRoute("GET", `${PATH}/:id`, (config) => {
    const set = mockPlateSets().find((item) => item.id === pathParams(config).id);
    return set ? ok(view(set)) : fail(404, "PLATE_SET_NOT_FOUND", "No plate set");
  });

  action("extension", (set, body) => {
    if (set.status !== "IN_USE" || perRun(set)) return stateInvalid();
    const until = text(body.until);
    if (until && until <= today()) return invalid("until", "Future");
    record(set, "EXTENDED", {
      extendedUntilBefore: set.extendedUntil,
      extendedUntilAfter: until || set.extendedUntil,
      note: text(body.note),
    });
    set.extendedUntil = until || set.extendedUntil;
    if (typeof body.units === "number") set.extendedUnits = (set.extendedUnits ?? 0) + body.units;
    set.expired = false;
    return set;
  });

  action("remake", (set, body) => {
    const cause = text(body.cause);
    const ready =
      cause === "REMAKE_EXPIRED"
        ? set.status === "IN_USE" && set.expired
        : set.status === "RETIRED";
    if (!ready || perRun(set)) return stateInvalid();
    if (cause === "REMAKE_EXPIRED") {
      set.status = "RETIRED";
      set.retired = {
        kind: "REPLACED",
        reason: null,
        by: null,
        byName: "Bạn",
        at: new Date().toISOString(),
      };
      record(set, "RETIRED");
    }
    return born(set, cause, set.plateCount, body.companyBorne === true);
  });

  action("full-set", (set, body) => {
    if (!fullSetCauses(set).includes(text(body.cause)))
      return stateInvalid({ reason: "CAUSE_NOT_FOR_BASE" });
    const plates = platesOfFullSet(set);
    set.base = { ...set.base, fullSetCauses: [] };
    return born(set, text(body.cause), plates, text(body.cause) === "REMAKE_WORKSHOP");
  });

  action("retirement", (set, body) => {
    if (set.status === "RETIRED") return stateInvalid();
    set.status = "RETIRED";
    set.retired = {
      kind: text(body.kind),
      reason: text(body.reason),
      by: null,
      byName: "Bạn",
      at: new Date().toISOString(),
    };
    record(set, "RETIRED", { note: text(body.reason) });
    return set;
  });

  action("transfer", (set, body) => {
    if (set.status !== "IN_USE" || perRun(set)) return stateInvalid();
    const workshop = mockWorkshopOf(text(body.workshopId));
    if (!workshop) return fail(404, "WORKSHOP_NOT_FOUND", "Không tìm thấy xưởng");
    if (workshop.status !== "ACTIVE")
      return fail(409, "WORKSHOP_INACTIVE", "Xưởng này đã ngừng hoạt động");
    record(set, "TRANSFERRED", {
      holderBefore: set.holderWorkshopId,
      holderBeforeName: set.holderWorkshopName,
      holderAfter: workshop.id,
      holderAfterName: workshop.name,
    });
    set.holderWorkshopId = workshop.id;
    set.holderWorkshopName = workshop.name;
    return set;
  });

  registerMockRoute("PUT", `${PATH}/:id/cost`, (config) =>
    permissionGuard(PLATE_PRICE_PERMISSIONS.update, () => correctCost(config)),
  );
}

/** The Sales Manager's own figure: the set no longer follows the price list. */
function correctCost(config: AxiosRequestConfig) {
  const set = locked(config);
  if (!isSet(set)) return set;
  const correctable =
    set.status === "NOT_MADE" || (set.status === "IN_USE" && (perRun(set) || set.cost == null));
  if (!correctable) return stateInvalid();
  const cost = Number(bodyOf(config).cost);
  if (cost === set.cost) return invalid("cost", "Changed");
  record(set, "COST_CORRECTED", { costBefore: set.cost, costAfter: cost });
  set.cost = cost;
  set.unitPrice = null;
  return ok(view(set));
}
