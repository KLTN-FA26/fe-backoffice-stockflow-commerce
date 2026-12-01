/**
 * Mock routes — phí vận chuyển theo ngân sách xe (HOP-DONG-API §3.2 S1–S6, §3.4 F3, F5–F10, §3.5 R1). Chỉ dùng khi
 * USE_MOCK=true. Quyền lấy từ phiên mock như BE `@RequiresPermission`; trả đúng errorCode BE để FE map câu tiếng Việt.
 */

import { FULFILLMENT_DISPATCH_PERMISSIONS } from "@/constants";
import { FREIGHT_API } from "@/constants/freight";
import {
  CONSOLIDATION_SETTING_PERMISSIONS,
  FREIGHT_BUDGET_SETTING_PERMISSIONS,
  FREIGHT_OVERRUN_PERMISSIONS,
  FREIGHT_REPORT_PERMISSIONS,
} from "@/constants/permissions";
import { FREIGHT_OVERRUN_REVIEW_STATUS as S } from "@/constants/statuses";

import { registerMockRoute } from "./mock-adapter";
import { getDispatchState, MOCK_DISPATCHER } from "./mock-dispatch-store";
import { loadDetailView } from "./mock-dispatch-view";
import {
  approvalLimitOf,
  budgetOfCartons,
  coveringReview,
  freightMock,
  overrunNeeded,
  reviewView,
} from "./mock-freight-store";
import { bodyOf, fail, ok, pageOf, queryOf, text, validationFailed } from "./mock-route-utils";
import { currentActor, routeParam } from "./mock-routes-fulfillment-store";

import type { AxiosRequestConfig } from "axios";
import type { PermissionCode } from "@/lib/auth/me-permissions";
import type { MockReview } from "./mock-freight-store";
import type { MockResponseShape } from "./mock-route-utils";

const FREIGHT_DISPATCH_PERMISSION = FULFILLMENT_DISPATCH_PERMISSIONS.update;
const forbidden = () => fail(403, "FORBIDDEN", "Access denied");
const stamp = () => new Date().toISOString();
const page = (config: AxiosRequestConfig) => {
  const q = queryOf(config);
  return { page: Number(q.get("page") ?? 0), size: Number(q.get("size") ?? 10) };
};

async function guarded(
  permission: PermissionCode,
  apply: (userId: string) => MockResponseShape | Promise<MockResponseShape>,
): Promise<MockResponseShape> {
  const actor = await currentActor();
  return actor.can(permission) ? apply(actor.userId) : forbidden();
}

/* ── Tham số (S1–S6) ─────────────────────────────────────────────────── */

function registerSettingRoutes() {
  const B = FREIGHT_BUDGET_SETTING_PERMISSIONS;
  const C = CONSOLIDATION_SETTING_PERMISSIONS;
  registerMockRoute("GET", FREIGHT_API.budgetSetting, () =>
    guarded(B.read, () => ok(freightMock.budget)),
  );
  registerMockRoute("GET", FREIGHT_API.budgetSettingChanges, (config) =>
    guarded(B.read, () => {
      const p = page(config);
      return ok(pageOf(freightMock.budgetChanges, p.page, p.size));
    }),
  );
  registerMockRoute("PUT", FREIGHT_API.budgetSetting, (config) =>
    guarded(B.update, () => {
      const body = bodyOf(config);
      const current = freightMock.budget;
      if (body.version !== current.version) return fail(409, "OPTIMISTIC_LOCK", "Stale version");
      const contingency = Number(body.contingencyPercent);
      const threshold = Number(body.overrunThresholdPercent);
      if (![contingency, threshold].every((v) => Number.isFinite(v) && v >= 0 && v <= 100))
        return validationFailed("contingencyPercent", "must be between 0 and 100");
      if (
        contingency === current.contingencyPercent &&
        threshold === current.overrunThresholdPercent
      )
        return ok(current);
      freightMock.budgetChanges.unshift({
        id: `fbc-${freightMock.budgetChanges.length + 1}`,
        changedAt: stamp(),
        changedByName: MOCK_DISPATCHER,
        contingencyBefore: current.contingencyPercent,
        contingencyAfter: contingency,
        thresholdBefore: current.overrunThresholdPercent,
        thresholdAfter: threshold,
        note: text(body.note) || null,
      });
      freightMock.budget = {
        contingencyPercent: contingency,
        overrunThresholdPercent: threshold,
        version: current.version + 1,
        updatedAt: stamp(),
        updatedByName: MOCK_DISPATCHER,
      };
      return ok(freightMock.budget);
    }),
  );
  registerMockRoute("GET", FREIGHT_API.consolidationSetting, () =>
    guarded(C.read, () => ok(freightMock.consolidation)),
  );
  registerMockRoute("GET", FREIGHT_API.consolidationSettingChanges, (config) =>
    guarded(C.read, () => {
      const p = page(config);
      return ok(pageOf(freightMock.consolidationChanges, p.page, p.size));
    }),
  );
  registerMockRoute("PUT", FREIGHT_API.consolidationSetting, (config) =>
    guarded(C.update, () => {
      const body = bodyOf(config);
      const current = freightMock.consolidation;
      if (body.version !== current.version) return fail(409, "OPTIMISTIC_LOCK", "Stale version");
      const allowed = body.consolidationAllowed === true;
      if (allowed === current.consolidationAllowed) return ok(current);
      freightMock.consolidationChanges.unshift({
        id: `csc-${freightMock.consolidationChanges.length + 1}`,
        changedAt: stamp(),
        changedByName: MOCK_DISPATCHER,
        allowedBefore: current.consolidationAllowed,
        allowedAfter: allowed,
        note: text(body.note) || null,
      });
      freightMock.consolidation = {
        consolidationAllowed: allowed,
        version: current.version + 1,
        updatedAt: stamp(),
        updatedByName: MOCK_DISPATCHER,
      };
      return ok(freightMock.consolidation);
    }),
  );
}

/* ── Ngân sách chuyến, yêu cầu duyệt (F3, F5–F10) ────────────────────── */

async function loadBudget(loadId: string) {
  const state = await getDispatchState();
  const load = state.loads.get(loadId);
  if (!load) return null;
  const view = loadDetailView(state, load);
  const threshold = freightMock.budget.overrunThresholdPercent;
  const budget = budgetOfCartons(view.expectedPackageCount);
  const reviews = [...freightMock.reviews.values()].filter((r) => r.loadId === loadId);
  return {
    load,
    view,
    response: {
      loadId,
      loadCode: load.code,
      freightBudget: budget,
      budgetStatus: "FULL",
      thresholdPercent: threshold,
      approvalLimit: approvalLimitOf(budget, threshold),
      cartons: view.expectedPackageCount,
      cartonsWithoutBudget: 0,
      orders: [],
      pendingReview: reviews.find((r) => r.status === S.REQUESTED)
        ? reviewView(reviews.find((r) => r.status === S.REQUESTED) as MockReview)
        : null,
      approvedReviews: reviews
        .filter((r) => r.status === S.APPROVED && r.freightBudget === budget)
        .map(reviewView),
      lastRejected: null,
      freightCheck: "CHECKED",
    },
  };
}

function registerReviewRoutes() {
  const LOADS = "/fulfillment/loads";
  registerMockRoute("GET", `${LOADS}/:id/freight-budget`, (config) =>
    guarded(FREIGHT_DISPATCH_PERMISSION, async () => {
      const found = await loadBudget(routeParam(config, "id"));
      return found ? ok(found.response) : fail(404, "LOAD_NOT_FOUND", "Load not found");
    }),
  );
  registerMockRoute("POST", `${LOADS}/:id/freight-overrun-reviews`, (config) =>
    guarded(FREIGHT_DISPATCH_PERMISSION, async (userId) => {
      const found = await loadBudget(routeParam(config, "id"));
      if (!found) return fail(404, "LOAD_NOT_FOUND", "Load not found");
      const body = bodyOf(config);
      const requestId = text(body.requestId);
      const replay = [...freightMock.reviews.values()].find((r) => r.requestId === requestId);
      if (replay) return ok(reviewView(replay));
      const price = Number(body.agreedPrice ?? 0);
      const { freightBudget, thresholdPercent } = found.response;
      // §1.10 review fix 2026-12-01: under the threshold, or an approval already covers this price
      if (
        !overrunNeeded(price, freightBudget, thresholdPercent) ||
        coveringReview(found.load.loadId, text(body.carrierId), price, freightBudget)
      )
        return fail(409, "FREIGHT_OVERRUN_NOT_NEEDED", "No review needed");
      if (found.response.pendingReview)
        return fail(409, "FREIGHT_OVERRUN_REVIEW_PENDING", "A request is already pending");
      const review: MockReview = {
        id: `for-${freightMock.reviews.size + 1}`,
        requestId,
        status: S.REQUESTED,
        loadId: found.load.loadId,
        loadCode: found.load.code,
        warehouseId: found.load.warehouseId,
        warehouseName: found.view.warehouseName ?? null,
        carrierId: text(body.carrierId),
        carrierName: null,
        priceExclVat: price,
        priceSource: "DISPATCHER",
        freightBudget,
        thresholdPercent,
        requestNote: text(body.note),
        requestedAt: stamp(),
        requestedBy: userId,
        requestedByName: MOCK_DISPATCHER,
        decidedAt: null,
        decidedBy: null,
        decidedByName: null,
        decisionNote: null,
        version: 0,
      };
      freightMock.reviews.set(review.id, review);
      return ok(reviewView(review), 201);
    }),
  );
  registerMockRoute("GET", FREIGHT_API.overrunReviews, (config) =>
    guarded(FREIGHT_OVERRUN_PERMISSIONS.read, () => {
      const status = queryOf(config).get("status");
      const rows = [...freightMock.reviews.values()].filter((r) => !status || r.status === status);
      const p = page(config);
      return ok(pageOf(rows.map(reviewView), p.page, p.size));
    }),
  );
  registerMockRoute("GET", `${FREIGHT_API.overrunReviews}/:id`, (config) =>
    guarded(FREIGHT_OVERRUN_PERMISSIONS.read, () => {
      const review = freightMock.reviews.get(routeParam(config, "id"));
      return review ? ok(reviewView(review)) : notFound();
    }),
  );
  const decide = (action: "approval" | "rejection" | "withdrawal") =>
    registerMockRoute("POST", `${FREIGHT_API.overrunReviews}/:id/${action}`, (config) =>
      guarded(
        action === "withdrawal" ? FREIGHT_DISPATCH_PERMISSION : FREIGHT_OVERRUN_PERMISSIONS.approve,
        (userId) => decideReview(routeParam(config, "id"), action, bodyOf(config), userId),
      ),
    );
  decide("approval");
  decide("rejection");
  decide("withdrawal");
}

const notFound = () =>
  fail(404, "FREIGHT_OVERRUN_REVIEW_NOT_FOUND", "Freight overrun request not found");

function decideReview(
  id: string,
  action: "approval" | "rejection" | "withdrawal",
  body: Record<string, unknown>,
  userId: string,
): MockResponseShape {
  const review = freightMock.reviews.get(id);
  if (!review) return notFound();
  if (body.version !== review.version) return fail(409, "OPTIMISTIC_LOCK", "Stale version");
  if (review.status !== S.REQUESTED)
    return fail(409, "FREIGHT_OVERRUN_REVIEW_NOT_PENDING", "Not pending");
  if (action !== "withdrawal" && review.requestedBy === userId)
    return fail(403, "FREIGHT_OVERRUN_REVIEW_SELF", "Four eyes");
  const reason = text(action === "rejection" ? body.reason : body.note);
  if (action === "rejection" && !reason) return validationFailed("reason", "must not be blank");
  review.status =
    action === "approval" ? S.APPROVED : action === "rejection" ? S.REJECTED : S.WITHDRAWN;
  review.decidedAt = stamp();
  review.decidedBy = userId;
  review.decidedByName = MOCK_DISPATCHER;
  review.decisionNote = reason || null;
  review.version += 1;
  return ok(reviewView(review));
}

/* ── Lãi lỗ vận chuyển (R1) ──────────────────────────────────────────── */

function registerReportRoutes() {
  registerMockRoute("GET", FREIGHT_API.pnl, (config) =>
    guarded(FREIGHT_REPORT_PERMISSIONS.read, () => {
      const q = queryOf(config);
      const priced = [...freightMock.booked.entries()];
      const rows = priced.map(([loadId, price]) => {
        const feeAllocated = price.freightBudget;
        const margin = feeAllocated - price.bookedPrice;
        return {
          orderId: loadId,
          // ASSUMPTION: mock gộp theo chuyến (đơn mock không có phí vận chuyển từ báo giá)
          orderNumber: price.loadCode,
          fee: feeAllocated,
          feeAllocated,
          cost: price.bookedPrice,
          margin,
          marginPercent: feeAllocated ? Math.round((margin * 10_000) / feeAllocated) / 100 : null,
          loads: 1,
          cartons: price.cartons,
          unpricedLoads: 0,
          priceUnavailableLoads: 0,
          weightBasis: "BUDGET",
          shareBasis: "VOLUME",
        };
      });
      const sum = (key: "feeAllocated" | "cost" | "margin") =>
        rows.reduce((total, row) => total + row[key], 0);
      const p = page(config);
      return ok({
        from: q.get("from"),
        to: q.get("to"),
        totals: {
          orders: rows.length,
          loads: rows.length,
          unpricedLoads: 0,
          priceUnavailableLoads: 0,
          feeAllocated: sum("feeAllocated"),
          cost: sum("cost"),
          margin: sum("margin"),
          marginPercent: null,
        },
        rows: pageOf(rows, p.page, p.size),
      });
    }),
  );
}

export function registerFreightMockRoutes(): void {
  registerSettingRoutes();
  registerReviewRoutes();
  registerReportRoutes();
}
