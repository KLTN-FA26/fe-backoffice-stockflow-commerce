/**
 * Mock of the pricing requests (HOP-DONG-API §2, §3) over `mock-pricing-request-store.ts`: list with the queue filters,
 * counts, prefill, create, revise, cancel / return, routing view, lock route, draw the quote. Version checks answer 409
 * OPTIMISTIC_LOCK, a step not allowed in the status 409 PRICING_REQUEST_STATE_INVALID. Registered at slot P9.
 */

import {
  PRICING_REQUEST_PERMISSIONS,
  PRICING_ROUTE_PERMISSIONS,
  QUOTE_PERMISSIONS,
} from "@/constants";

import { registerMockRoute } from "./mock-adapter";
import { permissionGuard } from "./mock-permission-guard";
import {
  ACTIONS_BY_STATUS,
  MOCK_PRICING_PRODUCERS,
  MOCK_PRICING_WAREHOUSES,
  mockIso,
  mockPricingRequests,
  mockUser,
  newMockPricingRequest,
  rowOf,
  viewOf,
} from "./mock-pricing-request-store";
import { registerRouteChangeMockRoutes } from "./mock-routes-route-changes";
import {
  bodyOf,
  fail,
  ok,
  optimisticLock,
  pageOf,
  pathParams,
  queryOf,
  text,
} from "./mock-route-utils";

import type { MockPricingRequest } from "./mock-pricing-request-store";
import type { MockResponseShape } from "./mock-route-utils";
import type { AxiosRequestConfig } from "axios";

const BASE = "/pricing-requests";
const STEP_STATUS: Record<string, string> = { ROUTING: "AWAITING_ROUTE", COSTING: "AWAITING_COST" };
const stateInvalid = () =>
  fail(409, "PRICING_REQUEST_STATE_INVALID", "The pricing request's status does not allow this");

/** The request named by the path, its version checked and `action` allowed in its status. */
export function lockedRequest(
  config: AxiosRequestConfig,
  action: string,
): MockPricingRequest | MockResponseShape {
  const request = mockPricingRequests().find((item) => item.id === pathParams(config).id);
  if (!request) return fail(404, "PRICING_REQUEST_NOT_FOUND", "No pricing request");
  if (Number(bodyOf(config).version) !== request.version) return optimisticLock();
  if (!(ACTIONS_BY_STATUS[request.status] ?? []).includes(action)) return stateInvalid();
  return request;
}
const isResponse = (value: unknown): value is MockResponseShape =>
  typeof value === "object" && value !== null && "status" in value && "headers" in value;

function bump(request: MockPricingRequest, patch: Record<string, unknown>) {
  Object.assign(request, patch, { version: request.version + 1 });
  return ok(viewOf(request));
}

function routingView(request: MockPricingRequest) {
  return {
    pricingRequestId: request.id,
    requestNumber: request.requestNumber,
    status: request.status,
    version: request.version,
    totalCartons: request.lines.reduce((sum, line) => sum + line.cartons, 0),
    totalVolumeM3: 12.5,
    deliveryAddress: request.deliveryAddress,
    batches: request.batches,
    warehouses: MOCK_PRICING_WAREHOUSES,
    lines: request.lines.map((line) => ({
      lineId: line.id,
      sku: line.sku,
      productName: `Ly in ${line.sku}`,
      printMethodCode: "OFFSET",
      printMethodName: "In offset",
      colourCount: 4,
      cartons: line.cartons,
      plateSet: null,
      producers: MOCK_PRICING_PRODUCERS.map((producer, index) => ({
        producer,
        standardLeadDays: 10 + index * 4,
        holdsPlates: index === 0,
        plateHeldByOther: false,
        missingAddress: false,
      })),
    })),
    prefill: null,
    currentRoute: request.route,
    routeHistory: request.routeHistory,
  };
}

function endStep(endpoint: string, action: string, status: string, key: "cancelled" | "returned") {
  registerMockRoute("POST", `${BASE}/:id/${endpoint}`, (config) =>
    permissionGuard(
      action === "CANCEL" ? PRICING_REQUEST_PERMISSIONS.update : PRICING_ROUTE_PERMISSIONS.update,
      () => {
        const request = lockedRequest(config, action);
        if (isResponse(request)) return request;
        const reason = text(bodyOf(config).reason);
        if (!reason)
          return fail(400, "VALIDATION_FAILED", "reason", [{ field: "reason", message: "reason" }]);
        const end = { at: mockIso(), by: mockUser("USER-MOCK", "Người dùng demo"), reason };
        return bump(request, {
          status,
          [key]: key === "returned" ? { ...end, from: "ROUTING" } : end,
        });
      },
    ),
  );
}

export function registerPricingRequestMockRoutes(): void {
  registerMockRoute("GET", `${BASE}/status-counts`, () =>
    permissionGuard(PRICING_REQUEST_PERMISSIONS.read, () => {
      const counts: Record<string, number> = { overdue: 0 };
      for (const request of mockPricingRequests())
        counts[request.status] = (counts[request.status] ?? 0) + 1;
      return ok(counts);
    }),
  );
  registerMockRoute("GET", `${BASE}/prefill`, (config) =>
    permissionGuard(PRICING_REQUEST_PERMISSIONS.create, () => {
      const query = queryOf(config);
      return ok({
        source: query.get("quoteRequestId")
          ? "QUOTE_REQUEST"
          : query.get("fromQuoteId") || query.get("fromOrderId")
            ? "REQUOTE"
            : "REORDER",
        customerId: query.get("customerId") ?? "cust-mock-1",
        customerName: "Công ty Cà phê Sáng",
        sourceQuoteRequestId: query.get("quoteRequestId"),
        requotedFromQuoteId: query.get("fromQuoteId"),
        requotedFromOrderId: query.get("fromOrderId"),
        batchCount: 2,
        deliveryDates: [],
        deliveryAddressId: "addr-mock-1",
        lines: query.get("quoteRequestId")
          ? [{ sku: "LY-SANG-12OZ", unitsPerCarton: 1000, cartons: 40, batchCartons: [20, 20] }]
          : [],
        warnings: [],
      });
    }),
  );
  registerMockRoute("GET", BASE, (config) =>
    permissionGuard(PRICING_REQUEST_PERMISSIONS.read, () => {
      const query = queryOf(config);
      const status = query.get("status") ?? STEP_STATUS[query.get("step") ?? ""];
      const q = (query.get("q") ?? "").toLowerCase();
      const rows = mockPricingRequests()
        .filter((request) => !status || request.status === status)
        .filter((request) => query.get("overdue") !== "true" || request.overdue === true)
        .filter(
          (request) =>
            !q ||
            `${request.requestNumber} ${String(request.customerName)}`.toLowerCase().includes(q),
        )
        .map(rowOf);
      return ok(pageOf(rows, Number(query.get("page") ?? 0), Number(query.get("size") ?? 20)));
    }),
  );
  registerMockRoute("POST", BASE, (config) =>
    permissionGuard(PRICING_REQUEST_PERMISSIONS.create, () => {
      const body = bodyOf(config) as {
        customerId: string;
        source: string;
        batchCount: number;
        lines: MockPricingRequest["lines"];
      };
      if (!body.lines?.length) return fail(400, "PRICING_REQUEST_LINES_INVALID", "lines");
      return ok(
        viewOf(newMockPricingRequest({ ...body, customerName: "Công ty Cà phê Sáng" })),
        201,
      );
    }),
  );
  registerMockRoute("GET", `${BASE}/:id`, (config) =>
    permissionGuard(PRICING_REQUEST_PERMISSIONS.read, () => {
      const request = mockPricingRequests().find((item) => item.id === pathParams(config).id);
      return request
        ? ok(viewOf(request))
        : fail(404, "PRICING_REQUEST_NOT_FOUND", "No pricing request");
    }),
  );
  registerMockRoute("POST", `${BASE}/:id/revisions`, (config) =>
    permissionGuard(PRICING_REQUEST_PERMISSIONS.create, () => {
      const request = lockedRequest(config, "REVISE");
      if (isResponse(request)) return request;
      const body = bodyOf(config) as { batchCount: number; lines: MockPricingRequest["lines"] };
      const next = newMockPricingRequest({
        ...body,
        customerId: String(request.customerId),
        customerName: String(request.customerName),
        source: String(request.source),
        revisionOf: request,
      });
      Object.assign(request, {
        status: "SUPERSEDED",
        supersededById: next.id,
        version: request.version + 1,
      });
      return ok(viewOf(next), 201);
    }),
  );
  endStep("cancellation", "CANCEL", "CANCELLED", "cancelled");
  endStep("route-return", "RETURN_ROUTING", "RETURNED", "returned");
  registerMockRoute("GET", `${BASE}/:id/routing`, (config) =>
    permissionGuard(PRICING_ROUTE_PERMISSIONS.read, () => {
      const request = mockPricingRequests().find((item) => item.id === pathParams(config).id);
      return request
        ? ok(routingView(request))
        : fail(404, "PRICING_REQUEST_NOT_FOUND", "No pricing request");
    }),
  );
  registerMockRoute("PUT", `${BASE}/:id/route`, (config) =>
    permissionGuard(PRICING_ROUTE_PERMISSIONS.update, () => {
      const current = mockPricingRequests().find((item) => item.id === pathParams(config).id);
      const request = lockedRequest(
        config,
        current?.status === "AWAITING_COST" ? "CORRECT_ROUTE" : "LOCK_ROUTE",
      );
      if (isResponse(request)) return request;
      const body = bodyOf(config) as {
        warehouseId: string;
        productionNote: string | null;
        lines: { lineId: string; producerId: string }[];
      };
      const warehouse = MOCK_PRICING_WAREHOUSES.find((item) => item.id === body.warehouseId);
      if (!warehouse) return fail(409, "PRICING_ROUTE_WAREHOUSE_INVALID", "warehouse");
      const routeNo = (request.route ? Number(request.route.routeNo) : 0) + 1;
      const route = {
        routeNo,
        cause: routeNo === 1 ? "INITIAL" : "CORRECTION",
        warehouse,
        productionNote: body.productionNote,
        lines: request.lines.map((line) => ({
          lineId: line.id,
          sku: line.sku,
          producer:
            MOCK_PRICING_PRODUCERS.find(
              (p) => p.id === body.lines.find((l) => l.lineId === line.id)?.producerId,
            ) ?? null,
        })),
        lockedBy: mockUser("USER-PC-01", "Điều phối demo"),
        lockedAt: mockIso(),
      };
      return bump(request, { status: "AWAITING_COST", route, costDueAt: mockIso(86_400_000) });
    }),
  );
  registerMockRoute("POST", `${BASE}/:id/quote`, (config) =>
    permissionGuard(QUOTE_PERMISSIONS.create, () => {
      const request = mockPricingRequests().find((item) => item.id === pathParams(config).id);
      if (!request) return fail(404, "PRICING_REQUEST_NOT_FOUND", "No pricing request");
      if (request.status !== "COSTED") return fail(409, "PRICING_REQUEST_NOT_COSTED", "Not costed");
      const quote = {
        id: `q-${request.id}`,
        quoteNumber: `BG-${request.requestNumber}`,
        status: "DRAFT",
        version: 0,
      };
      Object.assign(request, { status: "QUOTED", quote, version: request.version + 1 });
      return ok({ id: quote.id, quoteNumber: quote.quoteNumber, status: quote.status }, 201);
    }),
  );
  registerRouteChangeMockRoutes();
}
