/**
 * Mock routes — giá vốn & khung giá, hàng chờ giá vốn (BE `CostSheetController`, `MarginPolicyController`
 * margin-override, `CostRequestController`, `SkuComparisonController`). Chỉ dùng khi USE_MOCK=true. Đủ cho danh sách,
 * chi tiết, nhập, gia hạn, khung riêng, huỷ yêu cầu, trang theo yêu cầu báo giá; không kiểm quyền (adapter không có).
 * Đăng ký trong `activateMockAdapter()`: `import("./mock-routes-cost-pricing")` → `registerCostPricingMockRoutes()`.
 */

import type { AxiosRequestConfig } from "axios";

import { registerMockRoute } from "./mock-adapter";
import { costStore, MOCK_POLICY, skuFacts, type MockSheet } from "./mock-cost-pricing-store";
import {
  activeSheetOf,
  comparisonOf,
  defaultValidUntil,
  missingOf,
  requestView,
  sheetView,
  stateOf,
  summaryOf,
} from "./mock-cost-pricing-views";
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
const findSheet = (config: AxiosRequestConfig) =>
  costStore.sheets.find((s) => s.id === pathParams(config).id);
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
  const rows = costStore.sheets
    .filter((s) => s.status === "ACTIVE")
    .filter((s) => !sku || s.sku.includes(sku))
    .filter((s) => !state || stateOf(s) === state)
    .filter((s) => !q.get("customerId") || skuFacts(s.sku)?.customerId === q.get("customerId"))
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
  const days = Number(queryOf(config).get("withinDays") ?? MOCK_POLICY.noticeDays);
  const until = addDays(vnDay(), days);
  const rows = costStore.sheets
    .filter((s) => stateOf(s) === "VALID" && s.validUntil <= until)
    .map((s) => {
      const facts = skuFacts(s.sku);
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
function save(next: MockSheet) {
  for (const s of costStore.sheets)
    if (s.sku === next.sku && s.status === "ACTIVE") s.status = "SUPERSEDED";
  costStore.sheets.push(next);
  for (const r of costStore.requests) {
    if (r.sku === next.sku && r.status === "OPEN" && missingOf(r.cartons, r.sku).length === 0) {
      r.status = "FULFILLED";
      r.fulfilledAt = new Date().toISOString();
      r.version += 1;
    }
  }
  return ok(sheetView(next, true), 201);
}

async function enter(config: AxiosRequestConfig) {
  const body = bodyOf(config);
  const sku = text(body.sku).toUpperCase();
  if (!skuFacts(sku))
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
    status: "ACTIVE",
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
  return save({
    ...sheet,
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
  const kept = costStore.sheets.find((s) => s.band?.id === body.keptFromOverrideId)?.band;
  if (body.keptFromOverrideId && !kept)
    return validationFailed("keptFromOverrideId", "Khung không hợp lệ");
  const breaks = Array.isArray(body.breaks)
    ? (body.breaks as { minCartons: number; min: number; target: number }[])
    : [];
  sheet.band = {
    id: sheet.band?.id ?? crypto.randomUUID(),
    min: kept?.min ?? Number(body.minMarkupPercent),
    target: kept?.target ?? Number(body.targetMarkupPercent),
    breaks: kept?.breaks ?? breaks,
    reason: text(body.reason),
    setAt: new Date().toISOString(),
    keptFromOverrideId: kept?.id ?? null,
    version: (sheet.band?.version ?? -1) + 1,
  };
  return ok(sheetView(sheet, true));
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
  sheet.band = null;
  return ok(sheetView(sheet, true));
}

async function listRequests(config: AxiosRequestConfig) {
  const q = queryOf(config);
  const rows = costStore.requests
    .map(requestView)
    .filter((r) => !q.get("status") || r.status === q.get("status"))
    .filter((r) => !q.get("overdue") || String(r.overdue) === q.get("overdue"))
    .filter((r) => !q.get("customerId") || r.customerId === q.get("customerId"));
  const { page, size } = pageParams(q);
  return ok(pageOf(rows, page, size));
}

async function cancelRequest(config: AxiosRequestConfig) {
  const req = costStore.requests.find((r) => r.id === pathParams(config).id);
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
  if (!skuFacts(sku))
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
    kind: "SALES_ASK",
    quoteRequestId: null,
    quoteId: text(body.quoteId) || null,
    cartons,
    requestedAt: now,
    requestedByName: "Sale demo",
  };
  const open = costStore.requests.find((r) => r.sku === sku && r.status === "OPEN");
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
  costStore.requests.push(created);
  return ok(requestView(created), 201);
}

async function byQuoteRequest(config: AxiosRequestConfig) {
  const { id } = pathParams(config);
  const entries = costStore.requests
    .filter((r) => r.status === "OPEN" && r.sources.some((s) => s.quoteRequestId === id))
    .map((r) => ({
      request: requestView(r),
      currentSheet: summaryOf(activeSheetOf(r.sku)),
      revisionOfSheet: null,
    }));
  return ok(entries);
}

export function registerCostPricingMockRoutes(): void {
  registerMockRoute("GET", "/cost-sheets", listSheets);
  registerMockRoute("GET", "/cost-sheets/expiring", expiring);
  registerMockRoute("POST", "/cost-sheets", enter);
  registerMockRoute("GET", "/cost-sheets/:id", async (c) => {
    const sheet = findSheet(c);
    return sheet ? ok(sheetView(sheet, true)) : sheetNotFound();
  });
  registerMockRoute("POST", "/cost-sheets/:id/extension", extend);
  registerMockRoute("PUT", "/cost-sheets/:id/margin-override", putOverride);
  registerMockRoute("DELETE", "/cost-sheets/:id/margin-override", deleteOverride);
  registerMockRoute("GET", "/cost-sheets/:id/comparison", async (c) => {
    const sheet = findSheet(c);
    return sheet ? ok(comparisonOf(sheet.sku)) : sheetNotFound();
  });
  registerMockRoute("GET", "/customer-skus/:sku/cost-sheets", async (c) => {
    const sku = pathParams(c).sku.toUpperCase();
    const rows = costStore.sheets.filter((s) => s.sku === sku).reverse();
    return ok(rows.map((s) => sheetView(s, false)));
  });
  registerMockRoute("GET", "/customer-skus/:sku/cost-copy-candidates", async () => ok([]));
  registerMockRoute("GET", "/cost-requests", listRequests);
  registerMockRoute("POST", "/cost-requests", ask);
  registerMockRoute("POST", "/cost-requests/:id/cancellation", cancelRequest);
  registerMockRoute("GET", "/cost-requests/by-quote-request/:id", byQuoteRequest);
  registerMockRoute("GET", "/cost-requests/:id/comparison", async (c) => {
    const req = costStore.requests.find((r) => r.id === pathParams(c).id);
    return req ? ok(comparisonOf(req.sku)) : fail(404, "NOT_FOUND", "Không tìm thấy yêu cầu");
  });
}
