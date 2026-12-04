/**
 * Mock routes — kế hoạch xếp xe (docs 09 §4.2, §5), theo hợp đồng BE PR #161 (`LoadPlanController`): đọc cần
 * `fulfillment-load-plans:READ`, lập cần `:CREATE`, mọi bước sau cần `:UPDATE` (lấy từ phiên mock như
 * `@RequiresPermission`). Mọi thay đổi gửi `expectedVersion` (409 OPTIMISTIC_LOCK); lập kế hoạch idempotent theo
 * `requestId`. Chỉnh tay `PUT …/placements` (PR F5) kiểm đủ luật BR-10 ở `mock-load-plan-edit.ts`.
 */

import {
  FULFILLMENT_CONTROLLED_CANCELLATION_PERMISSIONS,
  LOAD_PLAN_PERMISSIONS,
  LOAD_PLAN_SELECTION_MODES,
  LOAD_PLAN_STATUSES,
} from "@/constants";

import { registerMockRoute } from "./mock-adapter";
import { mockLoadingSheetPdf } from "./mock-loading-sheet-pdf";
import { editPlacements } from "./mock-load-plan-edit";
import * as previews from "./mock-load-plan-preview";
import * as ops from "./mock-load-plan-ops";
import { reconciliationView } from "./mock-load-plan-reconciliation";
import {
  getMockPlans,
  getMockShipments,
  heldPackageIds,
  nextLoadPlan,
} from "./mock-load-plan-store";
import {
  candidateView,
  layoutView,
  loadPlanWarehouseRefs,
  planDetail,
  planOf,
  planRow,
} from "./mock-load-plan-view";
import { fail, ok } from "./mock-route-utils";
import { currentActor, routeParam } from "./mock-routes-fulfillment-store";
import {
  BE_DEFAULT_PAGE_SIZE,
  BE_MAX_PAGE_SIZE,
  bePage,
  parseJsonBody,
  readInt,
  readParams,
  readString,
} from "./mock-routes-purchase-orders-store";

import type { AxiosRequestConfig } from "axios";
import type { LoadPlanSelectionMode } from "@/constants";
import type { PermissionCode } from "@/lib/auth/me-permissions";
import type { MockResponseShape } from "./mock-route-utils";
import type { MockPlan } from "./mock-load-plan-store";

const PATH = "/fulfillment/load-plans";
const P = LOAD_PLAN_PERMISSIONS;

const notFound = () => fail(404, "LOAD_PLAN_NOT_FOUND", "Load plan not found");
const invalid = (field: string, message: string) =>
  fail(400, "VALIDATION_FAILED", "Invalid request data", [{ field, message }]);

const strings = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((v): v is string => typeof v === "string") : [];

const modeOf = (value: unknown): LoadPlanSelectionMode | null => {
  const found = LOAD_PLAN_SELECTION_MODES.find((mode) => mode === value);
  return found ?? null;
};

async function guarded(
  permission: PermissionCode,
  handle: () => MockResponseShape,
): Promise<MockResponseShape> {
  await loadPlanWarehouseRefs();
  return (await currentActor()).can(permission)
    ? handle()
    : fail(403, "FORBIDDEN", "Access denied");
}

/** Bước ghi lên một kế hoạch: tìm kế hoạch, kiểm `expectedVersion`, chạy thao tác, trả `PlanDetail` mới. */
function step(
  pattern: string,
  run: (
    plan: MockPlan,
    body: Record<string, unknown>,
    config: AxiosRequestConfig,
  ) => MockResponseShape | null,
  /** Mã quyền BE đòi; mặc định `fulfillment-load-plans:UPDATE`. */
  permission: PermissionCode = P.update,
): void {
  registerMockRoute("POST", pattern, (config) =>
    guarded(permission, () => {
      const plan = planOf(routeParam(config, "id"));
      if (!plan) return notFound();
      const body = parseJsonBody(config.data);
      if (body.expectedVersion !== plan.version)
        return fail(409, "OPTIMISTIC_LOCK", `Load plan ${plan.code} changed meanwhile; reload it`);
      return run(plan, body, config) ?? ok(planDetail(plan));
    }),
  );
}

/** BE `LoadPlanService`: `sourceType` vắng hoặc ORDER; khác (TRANSFER đã bỏ) là VALIDATION_FAILED `LOAD_PLAN_SOURCE_INVALID`. */
const isOrderSource = (value: unknown): boolean =>
  value === undefined || value === null || value === "" || value === "ORDER";

const sourceInvalid = () =>
  fail(400, "VALIDATION_FAILED", "Invalid request data", [
    { field: "sourceType", message: "ORDER", code: "LOAD_PLAN_SOURCE_INVALID" },
  ]);

export function registerLoadPlanMockRoutes(): void {
  registerMockRoute("GET", "/fulfillment/load-plan-candidates", (config) =>
    guarded(P.read, () => {
      const params = readParams(config);
      const warehouseId = readString(params.warehouseId);
      if (!warehouseId) return invalid("warehouseId", "must not be null");
      const held = heldPackageIds(readString(params.loadPlanId) || undefined);
      // BE `requireOrderSource`: chỉ còn nguồn ORDER (chuyển kho liên kho đã bỏ)
      if (!isOrderSource(params.sourceType)) return sourceInvalid();
      const rows = getMockShipments()
        .filter((s) => s.warehouseId === warehouseId)
        .map((s) => candidateView(s, held))
        // Lô mà mọi kiện đều thuộc kế hoạch khác thì không còn là ứng viên
        .filter((candidate) => candidate.packages.length > 0);
      return ok(rows);
    }),
  );

  registerMockRoute("POST", PATH, (config) =>
    guarded(P.create, () => {
      const body = parseJsonBody(config.data);
      const requestId = readString(body.requestId);
      const warehouseId = readString(body.warehouseId);
      if (!requestId) return invalid("requestId", "must not be null");
      if (!warehouseId) return invalid("warehouseId", "must not be null");
      const plans = getMockPlans();
      const replay = [...plans.values()].find((plan) => plan.requestId === requestId);
      if (replay) return ok(planDetail(replay), 201);
      const mode = body.selectionMode === undefined ? "SINGLE_TYPE" : modeOf(body.selectionMode);
      if (!mode)
        return invalid(
          "selectionMode",
          "must be SINGLE_TYPE, FEWEST_VEHICLES, KEEP_LINES, PRIORITY_FILL or OVER_CAPACITY",
        );
      if (!isOrderSource(body.sourceType)) return sourceInvalid();
      const shipmentIds = strings(body.shipmentIds);
      const vehicleTypeIds = strings(body.vehicleTypeIds);
      const refused = ops.checkInputs(warehouseId, shipmentIds, vehicleTypeIds);
      if (refused) return refused;
      const { loadPlanId, code } = nextLoadPlan();
      const plan: MockPlan = {
        loadPlanId,
        code,
        requestId,
        warehouseId,
        selectionMode: mode,
        status: "DRAFT",
        note: readString(body.note) || null,
        vehicleTypeIds,
        shipmentIds,
        vehicles: [],
        unplaced: new Map(),
        leftBehind: [],
        acknowledgement: null,
        createdAt: new Date().toISOString(),
        calculatedAt: null,
        confirmedAt: null,
        reopenedAt: null,
        reopenReason: null,
        cancelledAt: null,
        cancelReason: null,
        version: 0,
      };
      plans.set(loadPlanId, plan);
      return ok(planDetail(plan), 201);
    }),
  );

  registerMockRoute("GET", PATH, (config) =>
    guarded(P.read, () => {
      const params = readParams(config);
      const status = readString(params.status).toUpperCase();
      const search = readString(params.search).toUpperCase();
      const warehouseId = readString(params.warehouseId);
      if (status && !LOAD_PLAN_STATUSES.some((known) => known === status))
        return invalid("status", "unknown status");
      const size = Math.min(
        BE_MAX_PAGE_SIZE,
        Math.max(1, readInt(params.size, BE_DEFAULT_PAGE_SIZE)),
      );
      const rows = [...getMockPlans().values()]
        .filter((plan) => !warehouseId || plan.warehouseId === warehouseId)
        .filter((plan) => !status || plan.status === status)
        .filter((plan) => !search || plan.code.toUpperCase().includes(search))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .map(planRow);
      return ok(bePage(rows, Math.max(0, readInt(params.page, 0)), size));
    }),
  );

  registerMockRoute("GET", `${PATH}/:id`, (config) =>
    guarded(P.read, () => {
      const plan = planOf(routeParam(config, "id"));
      return plan ? ok(planDetail(plan)) : notFound();
    }),
  );

  registerMockRoute("GET", `${PATH}/:id/layouts`, (config) =>
    guarded(P.read, () => {
      const plan = planOf(routeParam(config, "id"));
      return plan ? ok(plan.vehicles.map(layoutView)) : notFound();
    }),
  );

  registerMockRoute("GET", `${PATH}/:id/vehicles/:seq/layout`, (config) =>
    guarded(P.read, () => {
      const plan = planOf(routeParam(config, "id"));
      if (!plan) return notFound();
      const vehicle = plan.vehicles.find((v) => v.seq === Number(routeParam(config, "seq")));
      return vehicle
        ? ok(layoutView(vehicle))
        : fail(404, "LOAD_PLAN_VEHICLE_NOT_FOUND", "This vehicle is not in the load plan");
    }),
  );

  // BE: PDF phiếu xếp hàng của một xe (WF4-PDF-PRINT-1118); cùng quyền đọc với bố cục
  registerMockRoute("GET", `${PATH}/:id/vehicles/:seq/loading-sheet.pdf`, (config) =>
    guarded(P.read, () => {
      const plan = planOf(routeParam(config, "id"));
      if (!plan) return notFound();
      // BE: the diagram is final once the plan is confirmed (09 §4.2 step 5, §5.3)
      if (plan.status !== "CONFIRMED" && plan.status !== "DISPATCHED")
        return fail(
          409,
          "INVALID_LOAD_PLAN_TRANSITION",
          "The load plan cannot do that in its current status",
        );
      const seq = Number(routeParam(config, "seq"));
      const vehicle = plan.vehicles.find((v) => v.seq === seq);
      if (!vehicle)
        return fail(404, "LOAD_PLAN_VEHICLE_NOT_FOUND", "This vehicle is not in the load plan");
      return {
        status: 200,
        data: mockLoadingSheetPdf(
          plan.code,
          seq,
          layoutView(vehicle).boxes.map((box) => box.label),
        ),
        headers: {
          "content-type": "application/pdf",
          "content-disposition": `attachment; filename="loading-sheet-${plan.code}-vehicle${seq}.pdf"`,
        },
      };
    }),
  );

  registerMockRoute("GET", `${PATH}/:id/reconciliation`, (config) =>
    guarded(P.read, () => {
      const plan = planOf(routeParam(config, "id"));
      return plan ? ok(reconciliationView(plan)) : notFound();
    }),
  );

  registerMockRoute("PUT", `${PATH}/:id/inputs`, (config) =>
    guarded(P.update, () => {
      const plan = planOf(routeParam(config, "id"));
      if (!plan) return notFound();
      const body = parseJsonBody(config.data);
      if (body.expectedVersion !== plan.version)
        return fail(409, "OPTIMISTIC_LOCK", `Load plan ${plan.code} changed meanwhile; reload it`);
      const mode =
        body.selectionMode === undefined ? plan.selectionMode : modeOf(body.selectionMode);
      if (!mode)
        return invalid(
          "selectionMode",
          "must be SINGLE_TYPE, FEWEST_VEHICLES, KEEP_LINES, PRIORITY_FILL or OVER_CAPACITY",
        );
      const refused = ops.setInputs(plan, {
        shipmentIds: strings(body.shipmentIds),
        vehicleTypeIds: strings(body.vehicleTypeIds),
        selectionMode: mode,
      });
      return refused ?? ok(planDetail(plan));
    }),
  );

  registerMockRoute("PUT", `${PATH}/:id/placements`, (config) =>
    guarded(P.update, () => {
      const plan = planOf(routeParam(config, "id"));
      if (!plan) return notFound();
      const body = parseJsonBody(config.data);
      if (body.expectedVersion !== plan.version)
        return fail(409, "OPTIMISTIC_LOCK", `Load plan ${plan.code} changed meanwhile; reload it`);
      return editPlacements(plan, body) ?? ok(planDetail(plan));
    }),
  );
  step(`${PATH}/:id/calculation`, (plan) => ops.calculate(plan));
  // XEP-THU: tính xếp xe CHƯA lưu; kế hoạch thật không đổi tới khi "lưu kết quả" (acceptance)
  step(`${PATH}/:id/previews`, (plan, body) => previews.previewPlan(plan, body));
  step(`${PATH}/:id/vehicles/:seq/previews`, (plan, body, config) =>
    previews.previewVehicle(plan, Number(routeParam(config, "seq")), body),
  );
  registerMockRoute("POST", `${PATH}/:id/previews/:previewId/acceptance`, (config) =>
    guarded(P.update, () => {
      const plan = planOf(routeParam(config, "id"));
      if (!plan) return notFound();
      const body = parseJsonBody(config.data);
      return previews.acceptPreview(plan, routeParam(config, "previewId"), body.expectedVersion);
    }),
  );
  registerMockRoute("DELETE", `${PATH}/:id/previews/:previewId`, (config) =>
    guarded(P.update, () => {
      const plan = planOf(routeParam(config, "id"));
      return plan ? previews.discardPreview(plan, routeParam(config, "previewId")) : notFound();
    }),
  );
  step(`${PATH}/:id/shipments/:shipmentId/removal`, (plan, _body, config) =>
    ops.removeShipment(plan, routeParam(config, "shipmentId")),
  );
  step(`${PATH}/:id/vehicles/:seq/recalculation`, (plan, body, config) =>
    ops.recalculateVehicle(plan, Number(routeParam(config, "seq")), strings(body.addPackageIds)),
  );
  step(`${PATH}/:id/unplaced-acknowledgement`, (plan, body) =>
    ops.acknowledgeUnplaced(plan, readString(body.note) || null),
  );
  step(`${PATH}/:id/confirmation`, (plan) => ops.confirm(plan));
  step(`${PATH}/:id/reopening`, (plan, body) => ops.reopen(plan, readString(body.reason)));
  step(`${PATH}/:id/cancellation`, (plan, body) => ops.cancel(plan, readString(body.reason)));
  // SCRUM-474 UNLOAD-DESIGN: huỷ có kiểm soát — quyền riêng của quản lý kho, không phải `fulfillment-load-plans:UPDATE`
  step(
    `${PATH}/:id/controlled-cancellation`,
    (plan, body) => ops.cancelControlled(plan, readString(body.reasonCode), readString(body.note)),
    FULFILLMENT_CONTROLLED_CANCELLATION_PERMISSIONS.update,
  );
}
