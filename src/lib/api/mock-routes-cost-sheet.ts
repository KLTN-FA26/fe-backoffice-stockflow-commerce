/**
 * Mock routes of package P3 — cost sheets and their bands, the cost request queue (BE `CostSheetController`,
 * `MarginPolicyController` margin-override, `CostRequestController`, `SkuComparisonController`). Sheets live in
 * `mock-cost-store.ts`, so a sheet saved here moves what the quote form's mock price check answers. Each route checks
 * the code its BE endpoint requires (`permissionGuard`). Registered by `mock-routes-quote-round.ts` (slot P3).
 */

import type { AxiosRequestConfig } from "axios";

import type { PermissionCode } from "@/lib/auth";
import type { MockResponseShape } from "./mock-route-utils";

import { COST_SHEET_PERMISSIONS, MARGIN_POLICY_PERMISSIONS } from "@/constants";

import { registerMockRoute } from "./mock-adapter";
import { mockCostRequests } from "./mock-cost-requests";
import {
  activeSheetOf,
  comparisonOf,
  defaultValidUntil,
  missingOf,
  newestSummaryOf,
  requestView,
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
  type MockCostSheet,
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
        version: s.version,
      };
    });
  return ok(rows);
}

/** Saving a sheet replaces the SKU's sheet in force and fulfils the request it now covers (BR-Q21). */
function save(next: MockCostSheet) {
  saveMockCostSheet(next);
  for (const r of mockCostRequests()) {
    if (r.sku === next.sku && r.status === "OPEN" && missingOf(r.cartons, r.sku).length === 0) {
      r.status = "FULFILLED";
      r.fulfilledAt = new Date().toISOString();
      r.version += 1;
    }
  }
  return ok(sheetView(findMockCostSheetById(next.id)!, true), 201);
}

async function enter(config: AxiosRequestConfig) {
  const body = bodyOf(config);
  const sku = text(body.sku).toUpperCase();
  if (!mockSkuFacts(sku))
    return fail(404, "CUSTOMER_SKU_NOT_FOUND", "Không tìm thấy SKU riêng của khách");
  const breaks = Array.isArray(body.breaks)
    ? (body.breaks as { minCartons: number; unitCost: number }[])
    : [];
  const counts = new Set(breaks.map((b) => b.minCartons));
  if (
    breaks.length < 1 ||
    breaks.length > 10 ||
    counts.size !== breaks.length ||
    breaks.some((b) => !(b.unitCost > 0))
  )
    return fail(400, "COST_SHEET_BREAKS_INVALID", "Các mức số thùng chưa hợp lệ", [
      { field: "breaks.minCartons", message: "Các mức số thùng chưa hợp lệ" },
    ]);
  const validFrom = text(body.validFrom) || vnDay();
  return save({
    id: crypto.randomUUID(),
    sku,
    origin: body.sourceSheetId ? "COPIED_FROM_PARENT" : "ENTERED",
    sourceSheetId: text(body.sourceSheetId) || null,
    validFrom,
    validUntil: text(body.validUntil) || defaultValidUntil(validFrom),
    breaks,
    band: null,
    enteredAt: new Date().toISOString(),
    note: text(body.note) || null,
    version: 0,
  });
}

async function extend(config: AxiosRequestConfig) {
  const sheet = findSheet(config);
  if (!sheet) return sheetNotFound();
  if (sheet.status !== "ACTIVE") return superseded(sheet.sku);
  if (bodyOf(config).version !== sheet.version) return optimisticLock();
  const { status: _status, ...rest } = sheet;
  return save({
    ...rest,
    id: crypto.randomUUID(),
    origin: "EXTENDED",
    validFrom: vnDay(),
    validUntil: defaultValidUntil(vnDay()),
    enteredAt: new Date().toISOString(),
    version: 0,
  });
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

async function listRequests(config: AxiosRequestConfig) {
  const q = queryOf(config);
  const rows = mockCostRequests()
    .map(requestView)
    .filter((r) => !q.get("status") || r.status === q.get("status"))
    .filter((r) => !q.get("overdue") || String(r.overdue) === q.get("overdue"))
    .filter((r) => !q.get("customerId") || r.customerId === q.get("customerId"));
  const { page, size } = pageParams(q);
  return ok(pageOf(rows, page, size));
}

async function cancelRequest(config: AxiosRequestConfig) {
  const req = mockCostRequests().find((r) => r.id === pathParams(config).id);
  if (!req) return fail(404, "NOT_FOUND", "Không tìm thấy yêu cầu");
  const body = bodyOf(config);
  if (req.status !== "OPEN") return fail(409, "COST_REQUEST_NOT_OPEN", "Yêu cầu này không còn mở");
  if (body.version !== req.version) return optimisticLock();
  if (!text(body.reason)) return validationFailed("reason", "Cần lý do");
  Object.assign(req, {
    status: "CANCELLED",
    cancelKind: "BY_SALES",
    cancelReason: text(body.reason),
    cancelledAt: new Date().toISOString(),
    version: req.version + 1,
  });
  return ok(requestView(req));
}

/** `CostRequestService.ask`: joins the SKU's open request (adding its counts) or opens one. */
async function ask(config: AxiosRequestConfig) {
  const body = bodyOf(config);
  const sku = text(body.sku).toUpperCase();
  if (!mockSkuFacts(sku))
    return fail(404, "CUSTOMER_SKU_NOT_FOUND", "Không tìm thấy SKU riêng của khách");
  const cartons = Array.isArray(body.cartons) ? (body.cartons as number[]) : [];
  if (
    cartons.length < 1 ||
    cartons.length > 20 ||
    cartons.some((c) => !Number.isInteger(c) || c < 1)
  )
    return validationFailed("cartons", "Số thùng chưa hợp lệ");
  const now = new Date().toISOString();
  const source = {
    id: crypto.randomUUID(),
    kind: "SALES_ASK" as const,
    quoteRequestId: null,
    quoteId: text(body.quoteId) || null,
    cartons,
    requestedAt: now,
    requestedByName: "Sale demo",
  };
  const open = mockCostRequests().find((r) => r.sku === sku && r.status === "OPEN");
  if (open) {
    open.sources.push(source);
    open.cartons = [...new Set([...open.cartons, ...cartons])].sort((a, b) => a - b);
    open.version += 1;
    return ok(requestView(open));
  }
  const created = {
    id: crypto.randomUUID(),
    sku,
    cartons: [...new Set(cartons)].sort((a, b) => a - b),
    sources: [source],
    openedAt: now,
    status: "OPEN" as const,
    cancelKind: null,
    cancelReason: null,
    fulfilledAt: null,
    cancelledAt: null,
    version: 0,
  };
  mockCostRequests().push(created);
  return ok(requestView(created), 201);
}

/**
 * `CostSheetShortcuts.byQuoteRequest`: every request a live source of the quote request names, in any status - open
 * ones first, then by SKU - with the SKU's newest sheet in any state and the newest of the SKU it revises. A SKU saved
 * stays listed, FULFILLED.
 */
async function byQuoteRequest(config: AxiosRequestConfig) {
  const { id } = pathParams(config);
  const entries = mockCostRequests()
    .filter((r) => r.sources.some((s) => s.quoteRequestId === id))
    .sort(
      (a, b) =>
        Number(a.status !== "OPEN") - Number(b.status !== "OPEN") || a.sku.localeCompare(b.sku),
    )
    .map((r) => {
      const view = requestView(r);
      return {
        request: view,
        currentSheet: newestSummaryOf(r.sku),
        revisionOfSheet: newestSummaryOf(view.revisionOf?.sku),
      };
    });
  return ok(entries);
}

/** BE `CostSheetShortcuts.copyCandidates`: the sheets in force of the SKU this one revises. */
async function copyCandidates(config: AxiosRequestConfig) {
  const facts = mockSkuFacts(pathParams(config).sku);
  const parent = facts?.revisionOf ? activeSheetOf(facts.revisionOf) : undefined;
  if (!facts || !parent) return ok([]);
  const owner = mockSkuFacts(parent.sku);
  return ok([
    {
      sheetId: parent.id,
      sku: parent.sku,
      customerSkuId: owner?.customerSkuId ?? "",
      customerId: owner?.customerId ?? "",
      customerName: owner?.customerName ?? null,
      revisedBy: true,
      sameCustomer: owner?.customerId === facts.customerId,
      state: stateOf(parent),
      validFrom: parent.validFrom,
      validUntil: parent.validUntil,
      breaks: parent.breaks,
    },
  ]);
}

const SHEET = COST_SHEET_PERMISSIONS;
// The cost-request queue is revoked (HOP-DONG-API §11); its codes stay literal here until the cost-sheet lane drops these
// routes, so the mock adapter still loads.
const REQUEST = {
  read: "sales-cost-requests:READ",
  create: "sales-cost-requests:CREATE",
  update: "sales-cost-requests:UPDATE",
} as const;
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
  registerMockRoute("POST", "/cost-sheets", guard(SHEET.create, enter));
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
  registerMockRoute("GET", "/cost-requests", guard(REQUEST.read, listRequests));
  registerMockRoute("POST", "/cost-requests", guard(REQUEST.create, ask));
  registerMockRoute(
    "POST",
    "/cost-requests/:id/cancellation",
    guard(REQUEST.update, cancelRequest),
  );
  registerMockRoute(
    "GET",
    "/cost-requests/by-quote-request/:id",
    guard(SHEET.read, byQuoteRequest),
  );
  registerMockRoute(
    "GET",
    "/cost-requests/:id/comparison",
    guard(SHEET.read, async (c) => {
      const req = mockCostRequests().find((r) => r.id === pathParams(c).id);
      return req ? ok(comparisonOf(req.sku)) : fail(404, "NOT_FOUND", "Không tìm thấy yêu cầu");
    }),
  );
}
