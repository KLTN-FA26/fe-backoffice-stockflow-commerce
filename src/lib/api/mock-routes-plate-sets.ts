/**
 * Mock `PlateSetController` (`/plate-sets`, `/plate-settings`) theo hợp đồng BE: lọc danh sách, chi tiết, sáu thao tác
 * với kiểm version (409 OPTIMISTIC_LOCK) và trạng thái (409 PLATE_SET_STATE_INVALID), cài báo trước 1–365 ngày.
 * Đăng ký ở chỗ P5 của `mock-routes-quote-round.ts`.
 */

import { paginatePage, registerMockRoute } from "./mock-adapter";
import { mockPlateSets, mockPlateSetting, nextMockPlateSetId } from "./mock-plate-set-store";
import { MOCK_PRODUCERS } from "./mock-production-sample-store";
import { bodyOf, fail, ok, optimisticLock, pathParams, queryOf, text } from "./mock-route-utils";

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

const list = (set: MockPlateSet) => ({ ...set, history: null, productionOrders: null });
const perRun = (set: MockPlateSet) => set.plateReuse === "PER_RUN";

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
  cost: number,
  companyBorne: boolean,
): MockPlateSet {
  const child: MockPlateSet = {
    ...from,
    id: nextMockPlateSetId(),
    cause,
    cost,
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
    remakeCostPrefill: null,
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
    return isSet(result) ? ok(result) : result;
  });
}

/** BE seed `V20270410000200__product_print_methods_seed.sql`: the print methods' codes and names (the fields read here). */
const MOCK_PRINT_METHODS = [
  { code: "SCREEN", name: "In lụa" },
  { code: "DRY_OFFSET", name: "In offset khô" },
  { code: "OFFSET", name: "In offset" },
  { code: "FLEXO", name: "In flexo" },
] as const;

export function registerPlateSetMockRoutes(): void {
  // The plate set names its method by code only; its screens read the name here (`lib/references/print-method-names`).
  registerMockRoute("GET", "/print-methods", () => ok(MOCK_PRINT_METHODS));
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
    const holderId = q.get("holderId");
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
      .filter((set) => !holderId || set.holderId === holderId)
      .filter((set) => within === null || expiringWithin(set, Number(within)));
    return ok(
      paginatePage(rows.map(list), Number(q.get("page")) || 0, Number(q.get("size")) || 20),
    );
  });

  registerMockRoute("GET", `${PATH}/:id`, (config) => {
    const set = mockPlateSets().find((item) => item.id === pathParams(config).id);
    return set ? ok(set) : fail(404, "PLATE_SET_NOT_FOUND", "No plate set");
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
    return born(set, cause, Number(body.cost), body.companyBorne === true);
  });

  action("full-set", (set, body) => {
    const causes = set.base?.fullSetCauses;
    if (!Array.isArray(causes) || !causes.includes(text(body.cause)))
      return stateInvalid({ reason: "CAUSE_NOT_FOR_BASE" });
    set.base = { ...set.base, fullSetCauses: [] };
    return born(set, text(body.cause), Number(body.cost), text(body.cause) === "REMAKE_WORKSHOP");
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
    const producer = MOCK_PRODUCERS.find((item) => item.id === text(body.producerId));
    if (!producer) return fail(404, "PRODUCER_NOT_FOUND", "No producer");
    record(set, "TRANSFERRED", {
      holderBeforeName: set.holderName,
      holderAfter: producer.id,
      holderAfterName: producer.name,
    });
    set.holderId = producer.id;
    set.holderName = producer.name;
    return set;
  });

  registerMockRoute("PUT", `${PATH}/:id/cost`, (config) => {
    const set = locked(config);
    if (!isSet(set)) return set;
    const correctable =
      set.status === "NOT_MADE" || (set.status === "IN_USE" && (perRun(set) || set.cost == null));
    if (!correctable) return stateInvalid();
    const cost = Number(bodyOf(config).cost);
    if (cost === set.cost) return invalid("cost", "Changed");
    record(set, "COST_CORRECTED", { costBefore: set.cost, costAfter: cost });
    set.cost = cost;
    return ok(set);
  });
}
