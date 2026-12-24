/**
 * Mock of the pricing requests (HOP-DONG-API §2, §3) over `mock-pricing-request-store.ts`: list with the queue filters,
 * counts, prefill, create, revise, cancel / return, the coordinator's confirmation, draw the quote. It also walks the
 * seeded requests to AWAITING_COST, COSTED and QUOTED through the same code (`onMockPricingSeed`). Version checks answer 409
 * OPTIMISTIC_LOCK, a step not allowed in the status 409 PRICING_REQUEST_STATE_INVALID. Registered at slot P9. Requests
 * are the demo customer's SKUs, so drawing the quote writes a real DRAFT into the quote mock (`writeMockDraft`).
 */

import {
  PRICING_REQUEST_PERMISSIONS,
  PRICING_ROUTE_PERMISSIONS,
  QUOTE_PERMISSIONS,
} from "@/constants";

import { registerMockRoute } from "./mock-adapter";
import { customerAddresses } from "./mock-quote-address-book";
import { permissionGuard } from "./mock-permission-guard";
import { findMockProject, MOCK_DESIGN_PROJECTS } from "./mock-quote-project";
import { writeMockDraft } from "./mock-quote-draw";
import { guarded } from "./mock-quote-refusal";
import { WF02_DEMO_CUSTOMER_ID, wf02Sku } from "./mock-quote-seed";
import { findMockQuote, quoteView } from "./mock-quote-store";
import { recordRequote } from "./mock-requote-store";
import { mockCostingLineIds, mockEnterCosts, resetMockCosting } from "./mock-cost-pricing";
import {
  ACTIONS_BY_STATUS,
  confirmMockPricingRequest,
  mockBatchDatesRefusal,
  mockCustomerName,
  mockIso,
  mockPricingRequests,
  mockUser,
  newMockPricingRequest,
  onMockPricingSeed,
  rowOf,
  viewOf,
} from "./mock-pricing-request-store";
import { belowMoqRefusal, mockMoqOf } from "./mock-pricing-moq";
import { mockQuoteRequestPrefill } from "./mock-routes-project-quote-requests";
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
const batchesRefusal = (error: { field: string; message: string }) =>
  fail(400, "PRICING_REQUEST_BATCHES_INVALID", error.message, [
    { ...error, code: "PRICING_REQUEST_BATCHES_INVALID" },
  ]);

/** The request named by the path, its version checked and `action` allowed in its status. */
/** The customer's default shipping address in the address book (BE `DeliveryAddressSnapshots.defaultShipping`). */
function defaultShippingOf(customerId: string): string | null {
  const shipping = customerAddresses(customerId).filter((address) => address.type === "SHIPPING");
  return shipping.find((address) => address.defaultAddress)?.addressId ?? null;
}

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

/** The design project holding every SKU of the request (the quote's project), else the customer's first. */
function projectOf(request: MockPricingRequest): string | undefined {
  const own = MOCK_DESIGN_PROJECTS.filter(
    (project) => project.customerId === String(request.customerId).toLowerCase(),
  );
  const skus = request.lines.map((line) => line.sku.toUpperCase());
  return (own.find((project) => skus.every((sku) => project.skus.includes(sku))) ?? own[0])?.id;
}

/** §6.1: the DRAFT of a COSTED request, once (a second press answers the same quote). */
function drawQuote(config: AxiosRequestConfig): MockResponseShape {
  const request = mockPricingRequests().find((item) => item.id === pathParams(config).id);
  if (!request) return fail(404, "PRICING_REQUEST_NOT_FOUND", "No pricing request");
  return drawQuoteOf(request);
}

function drawQuoteOf(request: MockPricingRequest): MockResponseShape {
  const drawn = request.quote ? findMockQuote(request.quote.id) : undefined;
  if (drawn) return ok(quoteView(drawn), 201);
  if (request.status !== "COSTED") return fail(409, "PRICING_REQUEST_NOT_COSTED", "Not costed");
  const projectId = projectOf(request);
  const stored = writeMockDraft({
    customerId: String(request.customerId),
    ...(projectId && findMockProject(projectId) ? { projectId } : {}),
    lines: request.lines.map((line) => ({
      sku: line.sku,
      cartons: line.cartons,
      batchCartons: line.batchCartons,
    })),
    plannedDeliveryBatches: Number(request.batchCount) || 1,
    pricingRequest: {
      id: request.id,
      requestNumber: request.requestNumber,
      revisionNo: request.revisionNo,
      status: "QUOTED",
    },
  });
  const fromQuoteId = request.requotedFromQuoteId;
  const fromOrderId = request.requotedFromOrderId;
  if (typeof fromQuoteId === "string" || typeof fromOrderId === "string")
    recordRequote(stored.id, {
      quoteId: typeof fromQuoteId === "string" ? fromQuoteId : null,
      orderId: typeof fromOrderId === "string" ? fromOrderId : null,
    });
  const quote = {
    id: stored.id,
    quoteNumber: stored.quoteNumber,
    status: stored.status,
    version: stored.version,
  };
  Object.assign(request, { status: "QUOTED", quote, version: request.version + 1 });
  return ok(quoteView(stored), 201);
}

/** DeliveryBatchSplit.even: the first batches take the remainder. */
function evenSplitOf(cartons: number, batches: number): number[] {
  const base = Math.floor(cartons / batches);
  return Array.from({ length: batches }, (_, i) => base + (i < cartons % batches ? 1 : 0));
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
      const fromQuote = findMockQuote(query.get("fromQuoteId") ?? "");
      const asked = mockQuoteRequestPrefill(query.get("quoteRequestId") ?? "");
      const customerId =
        query.get("customerId") ??
        fromQuote?.customerId ??
        asked?.customerId ??
        WF02_DEMO_CUSTOMER_ID;
      // §2.4: the customer's desiredBatchCount, else the count of their dates, else 1; a requote keeps its batches.
      const batchCount = asked?.batchCount ?? fromQuote?.plannedDeliveryBatches ?? 1;
      const line = (sku: string, cartons: number) => ({
        sku,
        unitsPerCarton: wf02Sku(sku)?.unitsPerCarton ?? 1000,
        moq: mockMoqOf(sku),
        cartons,
        batchCartons: evenSplitOf(cartons, batchCount),
      });
      return ok({
        source: query.get("quoteRequestId")
          ? "QUOTE_REQUEST"
          : query.get("fromQuoteId") || query.get("fromOrderId")
            ? "REQUOTE"
            : "REORDER",
        customerId,
        customerName: mockCustomerName(customerId),
        sourceQuoteRequestId: query.get("quoteRequestId"),
        requotedFromQuoteId: query.get("fromQuoteId"),
        requotedFromOrderId: query.get("fromOrderId"),
        projectId: asked?.projectId ?? null,
        batchCount,
        deliveryDates: asked?.deliveryDates ?? [],
        // BE `PricingRequestService.prefill`: the asked address, else the customer's default shipping address, else none -
        // never an id the address book does not hold (the picker would show nothing while the form held a value).
        deliveryAddressId: defaultShippingOf(customerId),
        lines: fromQuote
          ? fromQuote.lines.map((l) => line(l.sku, l.acceptedCartons ?? l.cartons))
          : asked
            ? [line(asked.sku, asked.cartons)]
            : query.getAll("skus").map((sku) => line(sku, 0)),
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
        // HOP-DONG-API-B §B5: yêu cầu của một khách (tab trên trang khách)
        .filter(
          (request) => !query.get("customerId") || request.customerId === query.get("customerId"),
        )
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
        requestedDeliveryDate?: string | null;
        deliveryDates?: string[];
        requotedFromQuoteId?: string | null;
        requotedFromOrderId?: string | null;
        belowMoqNote?: string | null;
      };
      if (!body.lines?.length) return fail(400, "PRICING_REQUEST_LINES_INVALID", "lines");
      const moqRefusal = belowMoqRefusal(body.lines, body.belowMoqNote);
      if (moqRefusal) return moqRefusal;
      const datesRefusal = mockBatchDatesRefusal(body);
      if (datesRefusal) return batchesRefusal(datesRefusal);
      const created = newMockPricingRequest({
        ...body,
        customerName: mockCustomerName(body.customerId),
      });
      Object.assign(created, {
        requotedFromQuoteId: body.requotedFromQuoteId ?? null,
        requotedFromOrderId: body.requotedFromOrderId ?? null,
        belowMoqNote: body.belowMoqNote?.trim() || null,
      });
      return ok(viewOf(created), 201);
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
      const body = bodyOf(config) as {
        batchCount: number;
        lines: MockPricingRequest["lines"];
        requestedDeliveryDate?: string | null;
        deliveryDates?: string[];
        belowMoqNote?: string | null;
      };
      const moqRefusal = belowMoqRefusal(body.lines ?? [], body.belowMoqNote);
      if (moqRefusal) return moqRefusal;
      const datesRefusal = mockBatchDatesRefusal(body);
      if (datesRefusal) return batchesRefusal(datesRefusal);
      const next = newMockPricingRequest({
        ...body,
        customerId: String(request.customerId),
        customerName: String(request.customerName),
        source: String(request.source),
        revisionOf: request,
      });
      next.belowMoqNote = body.belowMoqNote?.trim() || null;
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
  // §3.1 "Đáp ứng được": nothing chosen; a note of at most 1000 characters (blank = none)
  registerMockRoute("POST", `${BASE}/:id/feasibility-confirmation`, (config) =>
    permissionGuard(PRICING_ROUTE_PERMISSIONS.update, () => {
      const request = lockedRequest(config, "CONFIRM_FEASIBILITY");
      if (isResponse(request)) return request;
      const note = text(bodyOf(config).note);
      if (note.length > 1000)
        return fail(400, "VALIDATION_FAILED", "note", [{ field: "note", message: "note" }]);
      confirmMockPricingRequest(request, note || null);
      return ok(viewOf(request));
    }),
  );
  registerMockRoute(
    "POST",
    `${BASE}/:id/quote`,
    guarded((config) => permissionGuard(QUOTE_PERMISSIONS.create, () => drawQuote(config))),
  );
  onMockPricingSeed(walkSeed);
}

/** The seeded requests walked by the routes' own steps: confirmed, costed (sheets saved), quoted (a DRAFT drawn). */
function walkSeed(seeded: Record<"awaitingCost" | "costed" | "quoted", MockPricingRequest>) {
  resetMockCosting();
  confirmMockPricingRequest(seeded.awaitingCost, null);
  for (const request of [seeded.costed, seeded.quoted]) {
    confirmMockPricingRequest(request, "Kho Hồ Chí Minh in kịp cả hai đợt");
    const validUntil = mockIso(30 * 86_400_000).slice(0, 10);
    const costs = Object.fromEntries(mockCostingLineIds(request.id).map((id) => [id, 950]));
    mockEnterCosts(request.id, { validUntil, note: null, costs });
  }
  drawQuoteOf(seeded.quoted);
}
