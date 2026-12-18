/**
 * Mock routes of package P3 — cost sheets and their bands (BE `CostSheetController`, `MarginPolicyController`
 * margin-override, `SkuComparisonController`), and the costing step of a pricing request (HOP-DONG-API §4.1–4.3, §2.8
 * `cost-return`; `mock-cost-pricing.ts`). Sheets live in `mock-cost-store.ts`, so a cost entered here moves what the
 * quote form's mock price check answers. Since 18/12/2026 there is no `POST /cost-sheets` and no cost request queue.
 * Each route checks the code its BE endpoint requires (`permissionGuard`). Registered by `mock-routes-quote-round.ts`
 * (slot P3). The pricing request list and detail are NOT registered here (that feature's mock owns them).
 */

import type { AxiosRequestConfig } from "axios";

import type { PermissionCode } from "@/lib/auth";
import type { MockResponseShape } from "./mock-route-utils";

import { COST_SHEET_PERMISSIONS, MARGIN_POLICY_PERMISSIONS } from "@/constants";

import { registerMockRoute } from "./mock-adapter";
import {
  mockCostingFacts,
  mockCostingLineIds,
  mockCostingState,
  mockEnterCosts,
  mockPricingCosts,
} from "./mock-cost-pricing";
import {
  activeSheetOf,
  comparisonOf,
  defaultValidUntil,
  sheetView,
  stateOf,
} from "./mock-cost-sheet-views";
import {
  currentPolicy,
  findMockCostSheetById,
  mockCostSheets,
  mockSkuFacts,
  saveMockCostSheet,
  setMockSkuBand,
  type MockCostSheetRecord,
} from "./mock-cost-store";
import { permissionGuard } from "./mock-permission-guard";
import { addDays, vnDay } from "./mock-quote-seed";
import {
  bodyOf,
  fail,
  ok,
  optimisticLock,
  pageOf,
  pathParams,
  queryOf,
  text,
  validationFailed,
} from "./mock-route-utils";

const sheetNotFound = () => fail(404, "COST_SHEET_NOT_FOUND", "Không tìm thấy giá vốn");
const superseded = (sku: string) =>
  fail(409, "COST_SHEET_SUPERSEDED", "Giá vốn này đã được thay", [], {
    activeSheetId: activeSheetOf(sku)?.id,
  });
const findSheet = (config: AxiosRequestConfig) => findMockCostSheetById(pathParams(config).id);
const pageParams = (q: URLSearchParams) => ({
  page: Number(q.get("page") ?? 0),
  size: Number(q.get("size") ?? 20),
});

async function listSheets(config: AxiosRequestConfig) {
  const q = queryOf(config);
  const state = q.get("state");
  if (state === "SUPERSEDED") return ok(pageOf([], 0, pageParams(q).size));
  const sku = q.get("sku")?.toUpperCase() ?? "";
  const within = q.get("expiringWithinDays");
  const rows = mockCostSheets()
    .filter((s) => s.status === "ACTIVE")
    .filter((s) => !sku || s.sku.includes(sku))
    .filter((s) => !state || stateOf(s) === state)
    .filter((s) => !q.get("customerId") || mockSkuFacts(s.sku)?.customerId === q.get("customerId"))
    .filter((s) => q.get("hasOwnBand") !== "true" || s.band !== null)
    .filter((s) => !q.get("pricingRequestId") || s.pricingRequestId === q.get("pricingRequestId"))
    .filter((s) => !q.get("layer") || (q.get("layer") === "SKU") === (s.band !== null))
    .filter(
      (s) =>
        !within || (stateOf(s) === "VALID" && s.validUntil <= addDays(vnDay(), Number(within))),
    )
    .map((s) => sheetView(s, false));
  const { page, size } = pageParams(q);
  return ok(pageOf(rows, page, size));
}

async function expiring(config: AxiosRequestConfig) {
  const days = Number(
    queryOf(config).get("withinDays") ?? currentPolicy().defaults.costExpiryNoticeDays,
  );
  const until = addDays(vnDay(), days);
  const rows = mockCostSheets()
    .filter((s) => stateOf(s) === "VALID" && s.validUntil <= until)
    .map((s) => {
      const facts = mockSkuFacts(s.sku);
      return {
        sheetId: s.id,
        sku: s.sku,
        customerSkuId: facts?.customerSkuId ?? "",
        customerId: facts?.customerId ?? "",
        customerName: facts?.customerName ?? null,
        validUntil: s.validUntil,
        daysLeft: Math.round((Date.parse(s.validUntil) - Date.parse(vnDay())) / 86_400_000),
        inUse: true,
        ownBand: s.band !== null,
        pricingRequestId: s.pricingRequestId,
        pricingRequestNumber: s.pricingRequestNumber,
        version: s.version,
      };
    });
  return ok(rows);
}

async function extend(config: AxiosRequestConfig) {
  const sheet = findSheet(config);
  if (!sheet) return sheetNotFound();
  if (sheet.status !== "ACTIVE") return superseded(sheet.sku);
  if (bodyOf(config).version !== sheet.version) return optimisticLock();
  const { status: _status, ...rest } = sheet;
  const next = {
    ...rest,
    id: crypto.randomUUID(),
    origin: "EXTENDED" as const,
    validFrom: vnDay(),
    validUntil: defaultValidUntil(vnDay()),
    enteredAt: new Date().toISOString(),
    version: 0,
  };
  saveMockCostSheet(next);
  return ok(sheetView(findMockCostSheetById(next.id)!, true), 201);
}

async function putOverride(config: AxiosRequestConfig) {
  const sheet = findSheet(config);
  if (!sheet) return sheetNotFound();
  if (sheet.status !== "ACTIVE") return superseded(sheet.sku);
  const body = bodyOf(config);
  if (!text(body.reason))
    return fail(400, "MARGIN_OVERRIDE_REASON_REQUIRED", "Khung giá riêng của SKU phải ghi lý do", [
      { field: "reason", message: "Khung giá riêng của SKU phải ghi lý do" },
    ]);
  if (sheet.band && body.version !== sheet.band.version) return optimisticLock();
  const kept = mockCostSheets().find((s) => s.band?.id === body.keptFromOverrideId)?.band;
  if (body.keptFromOverrideId && !kept)
    return validationFailed("keptFromOverrideId", "Khung không hợp lệ");
  const breaks = Array.isArray(body.breaks)
    ? (body.breaks as { minCartons: number; min: number; target: number }[])
    : [];
  setMockSkuBand(sheet.id, {
    id: sheet.band?.id ?? crypto.randomUUID(),
    min: kept?.min ?? Number(body.minMarkupPercent),
    target: kept?.target ?? Number(body.targetMarkupPercent),
    breaks: kept?.breaks ?? breaks,
    reason: text(body.reason),
    setAt: new Date().toISOString(),
    keptFromOverrideId: kept?.id ?? null,
    version: (sheet.band?.version ?? -1) + 1,
  });
  return ok(sheetView(findMockCostSheetById(sheet.id)!, true));
}

async function deleteOverride(config: AxiosRequestConfig) {
  const sheet = findSheet(config);
  if (!sheet) return sheetNotFound();
  const q = queryOf(config);
  if (!text(q.get("note")))
    return fail(400, "MARGIN_OVERRIDE_REASON_REQUIRED", "Khung giá riêng của SKU phải ghi lý do", [
      { field: "note", message: "Khung giá riêng của SKU phải ghi lý do" },
    ]);
  if (!sheet.band || Number(q.get("version")) !== sheet.band.version) return optimisticLock();
  setMockSkuBand(sheet.id, null);
  return ok(sheetView(findMockCostSheetById(sheet.id)!, true));
}

/* ── The costing step of a pricing request (HOP-DONG-API §4, §2.8) ─────── */

const notAwaitingCost = () =>
  fail(409, "PRICING_REQUEST_STATE_INVALID", "Yêu cầu không còn chờ giá vốn");

/** `POST …/costs`: every line once, a whole VND ≥ 1 each; AWAITING_COST → COSTED. */
async function enterCosts(config: AxiosRequestConfig) {
  const { id } = pathParams(config);
  const state = mockCostingState(id);
  const body = bodyOf(config);
  if (state.status !== "AWAITING_COST") return notAwaitingCost();
  if (body.version !== state.version) return optimisticLock();
  const lines = Array.isArray(body.lines)
    ? (body.lines as { lineId?: unknown; unitCost?: unknown }[])
    : [];
  const costs: Record<string, number> = {};
  for (const line of lines)
    if (typeof line.lineId === "string" && typeof line.unitCost === "number")
      costs[line.lineId] = line.unitCost;
  const ids = mockCostingLineIds(id);
  if (
    lines.length !== ids.length ||
    ids.some((l) => !(costs[l]! >= 1 && Number.isInteger(costs[l])))
  )
    return fail(400, "PRICING_COSTS_INCOMPLETE", "Cần giá vốn cho mọi dòng");
  const validUntil = text(body.validUntil) || defaultValidUntil(vnDay());
  if (validUntil < vnDay())
    return fail(400, "COST_SHEET_VALIDITY_INVALID", "Hiệu lực chưa hợp lệ", [
      { field: "validUntil", message: "Hiệu lực không trước hôm nay" },
    ]);
  return ok(mockEnterCosts(id, { validUntil, note: text(body.note) || null, costs }));
}

/** `GET …/costs`: only once costed. */
async function pricingCosts(config: AxiosRequestConfig) {
  const { id } = pathParams(config);
  const state = mockCostingState(id);
  if (state.status !== "COSTED" && state.status !== "QUOTED") return notAwaitingCost();
  return ok(mockPricingCosts(id));
}

/** `POST …/cost-return`: AWAITING_COST → RETURNED with a reason. */
async function costReturn(config: AxiosRequestConfig) {
  const { id } = pathParams(config);
  const state = mockCostingState(id);
  const body = bodyOf(config);
  if (state.status !== "AWAITING_COST") return notAwaitingCost();
  if (body.version !== state.version) return optimisticLock();
  const reason = text(body.reason);
  if (!reason || reason.length > 500) return validationFailed("reason", "Cần lý do");
  Object.assign(state, { status: "RETURNED", version: state.version + 1, returnReason: reason });
  return ok({
    id,
    requestNumber: state.requestNumber,
    status: state.status,
    version: state.version,
  });
}

/**
 * BE `CostSheetShortcuts.copyCandidates` (HOP-DONG-API §4.4): the SKU's latest sheet across requests, else the sheet in
 * force of the SKU it revises - the "Lần trước" prefill of a cost entry.
 */
async function copyCandidates(config: AxiosRequestConfig) {
  const facts = mockSkuFacts(pathParams(config).sku);
  if (!facts) return ok([]);
  const own = activeSheetOf(pathParams(config).sku.toUpperCase());
  const parent = facts.revisionOf ? activeSheetOf(facts.revisionOf) : undefined;
  const sheet = own ?? parent;
  if (!sheet) return ok([]);
  const owner = mockSkuFacts(sheet.sku);
  return ok([
    {
      sheetId: sheet.id,
      sku: sheet.sku,
      customerSkuId: owner?.customerSkuId ?? "",
      customerId: owner?.customerId ?? "",
      customerName: owner?.customerName ?? null,
      revisedBy: sheet === parent,
      sameCustomer: owner?.customerId === facts.customerId,
      state: stateOf(sheet),
      validFrom: sheet.validFrom,
      validUntil: sheet.validUntil,
      breaks: sheet.breaks,
    },
  ]);
}

const SHEET = COST_SHEET_PERMISSIONS;
const guard =
  (code: PermissionCode, run: (config: AxiosRequestConfig) => Promise<MockResponseShape>) =>
  (config: AxiosRequestConfig) =>
    permissionGuard(code, () => run(config));

const sheetOr404 = (
  config: AxiosRequestConfig,
  view: (sheet: MockCostSheetRecord) => unknown,
): Promise<MockResponseShape> => {
  const sheet = findSheet(config);
  return Promise.resolve(sheet ? ok(view(sheet)) : sheetNotFound());
};

export function registerCostSheetMockRoutes(): void {
  registerMockRoute("GET", "/cost-sheets", guard(SHEET.read, listSheets));
  registerMockRoute("GET", "/cost-sheets/expiring", guard(SHEET.read, expiring));
  registerMockRoute(
    "GET",
    "/cost-sheets/:id",
    guard(SHEET.read, (c) => sheetOr404(c, (s) => sheetView(s, true))),
  );
  registerMockRoute("POST", "/cost-sheets/:id/extension", guard(SHEET.create, extend));
  registerMockRoute(
    "PUT",
    "/cost-sheets/:id/margin-override",
    guard(MARGIN_POLICY_PERMISSIONS.update, putOverride),
  );
  registerMockRoute(
    "DELETE",
    "/cost-sheets/:id/margin-override",
    guard(MARGIN_POLICY_PERMISSIONS.update, deleteOverride),
  );
  registerMockRoute(
    "GET",
    "/cost-sheets/:id/comparison",
    guard(SHEET.read, (c) => sheetOr404(c, (s) => comparisonOf(s.sku))),
  );
  registerMockRoute(
    "GET",
    "/customer-skus/:sku/cost-sheets",
    guard(SHEET.read, async (c) => {
      const sku = pathParams(c).sku.toUpperCase();
      return ok(
        mockCostSheets()
          .filter((s) => s.sku === sku)
          .map((s) => sheetView(s, false)),
      );
    }),
  );
  registerMockRoute(
    "GET",
    "/customer-skus/:sku/cost-copy-candidates",
    guard(SHEET.read, copyCandidates),
  );
  // Facts: `production-pricing-routes:READ` at the BE; the Accountant and the Coordinator hold it, as they hold
  // sales-cost-sheets:READ, which the mock checks (no constant of the new code in this lane).
  registerMockRoute(
    "GET",
    "/pricing-requests/:id/costing-facts",
    guard(SHEET.read, async (c) => ok(mockCostingFacts(pathParams(c).id))),
  );
  registerMockRoute("GET", "/pricing-requests/:id/costs", guard(SHEET.read, pricingCosts));
  registerMockRoute("POST", "/pricing-requests/:id/costs", guard(SHEET.create, enterCosts));
  registerMockRoute("POST", "/pricing-requests/:id/cost-return", guard(SHEET.create, costReturn));
}
