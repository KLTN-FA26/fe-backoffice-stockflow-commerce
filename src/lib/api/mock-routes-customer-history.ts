/**
 * Mock routes of P6 (BE PR #680): the customer history card (`CustomerHistoryController`, `...MarginsController`) and
 * "Báo giá lại" (`QuoteRequoteController`, `RequoteService`). Same answers and refusals as the BE, from the WF-02 order
 * store, the quote store and the cost store. Registered in the P6 slots of `mock-routes-quote-round.ts`.
 */

import { CUSTOMER_HISTORY_PERMISSIONS, QUOTE_PERMISSIONS } from "@/constants";

import { MOCK_DESIGN_PROJECTS } from "./mock-quote-project";
import { mockBandAt } from "./mock-cost-store";
import { findWf02Order, orderNet, wf02Orders } from "./mock-contract-orders";
import { registerMockRoute } from "./mock-adapter";
import { permissionGuard } from "./mock-permission-guard";
import { guarded, refuse, refuseNotFound } from "./mock-quote-refusal";
import { addDays, instantFromNow, vnDay, WF02_USERS } from "./mock-quote-seed";
import {
  findMockQuote,
  mockQuotes,
  nextQuoteNumber,
  priceFor,
  quoteView,
} from "./mock-quote-store";
import { recordRequote, requoteOfRequest } from "./mock-requote-store";
import { bodyOf, isUuidText, ok, pathParams, queryOf, text } from "./mock-route-utils";

import type { Wf02Order } from "./mock-contract-orders";
import type { MockQuote, MockQuoteLine } from "./mock-quote-store";
import type { MockRequotedFrom } from "./mock-requote-store";
import type { AxiosRequestConfig } from "axios";

/** Orders sold (BE: contract signed, neither cancelled) — the WF-02 store's statuses past the contract. */
const SOLD = new Set(["PENDING_PAYMENT", "CONFIRMED", "READY_TO_FULFILL", "ON_HOLD"]);
const soldOrders = (customerId: string) =>
  wf02Orders()
    .filter((order) => order.customerId === customerId && SOLD.has(order.status))
    .sort((a, b) => b.placedAt.localeCompare(a.placedAt));

function customerOf(config: AxiosRequestConfig): string {
  const id = (pathParams(config).customerId ?? "").toLowerCase();
  if (!isUuidText(id)) refuse(404, "CUSTOMER_NOT_FOUND", "Không tìm thấy khách hàng");
  return id;
}

/** `skus` asked (repeated or comma-separated), else the SKUs sold most recently (at most 50). */
function askedSkus(config: AxiosRequestConfig, orders: Wf02Order[]): string[] {
  const asked = queryOf(config)
    .getAll("skus")
    .flatMap((value) => value.split(","))
    .map((sku) => sku.trim().toUpperCase())
    .filter(Boolean);
  if (asked.length > 100) refuse(400, "VALIDATION_FAILED", "Tối đa 100 SKU một lần");
  if (asked.length > 0) return [...new Set(asked)];
  return [...new Set(orders.flatMap((order) => order.lines.map((line) => line.sku)))].slice(0, 50);
}

const salesOf = (orders: Wf02Order[], sku: string) =>
  orders.flatMap((order) =>
    order.lines
      .filter((line) => line.sku.toUpperCase() === sku)
      .map((line) => ({ order, unitPrice: line.unitPrice, cartons: line.cartons })),
  );

function summary(config: AxiosRequestConfig) {
  const customerId = customerOf(config);
  const orders = soldOrders(customerId);
  const yearAgo = addDays(vnDay(), -365);
  return {
    customerId,
    completedOrders: orders.length,
    revenue12m: orders
      .filter((o) => o.placedAt.slice(0, 10) >= yearAgo)
      .reduce((s, o) => s + orderNet(o), 0),
    firstOrderAt: orders.at(-1)?.placedAt ?? null,
    latestOrderAt: orders[0]?.placedAt ?? null,
    overdueAmount: 0,
    hasOverdue: false,
    failedDeliveries: 0,
    returns: 0,
    skus: askedSkus(config, orders).map((sku) => {
      const last = salesOf(orders, sku)[0];
      return {
        sku,
        lastSoldUnitPrice: last?.unitPrice ?? null,
        lastSoldOn: last ? last.order.placedAt.slice(0, 10) : null,
        lastOrderNumber: last?.order.orderNumber ?? null,
      };
    }),
  };
}

function margins(config: AxiosRequestConfig) {
  const customerId = customerOf(config);
  const orders = soldOrders(customerId);
  return {
    customerId,
    skus: askedSkus(config, orders).map((sku) => ({
      sku,
      sales: salesOf(orders, sku)
        .slice(0, 20)
        .map(({ order, unitPrice, cartons }) => {
          const cost = mockBandAt(sku, cartons).band?.unitCost ?? null;
          return {
            orderNumber: order.orderNumber,
            soldOn: order.placedAt.slice(0, 10),
            unitPrice,
            costAtTheTime: cost,
            marginOnPrice:
              cost === null || unitPrice <= 0
                ? null
                : Math.round(((unitPrice - cost) * 10000) / unitPrice) / 100,
          };
        }),
    })),
  };
}

const refused = (reason: string, message: string, more: Record<string, unknown> = {}): never =>
  refuse(409, "REQUOTE_SOURCE_INVALID", message, [], { reason, ...more });

interface Carried {
  sku: string;
  cartons: number;
  unitsPerCarton: number;
  taxRate: number | null;
  agreed: number | null;
}

/**
 * The project of the draft (BE: the source quote's, or the order's standard quote's; none → the draw-up refuses
 * QUOTE_PROJECT_REQUIRED). The mock seed quotes carry no project, so it falls back to the customer's first design project.
 */
function projectOf(quote: MockQuote | undefined, customerId: string): string {
  const project =
    quote?.projectId ??
    MOCK_DESIGN_PROJECTS.find((p) => p.customerId === customerId.toLowerCase())?.id;
  return project ?? refuse(409, "QUOTE_PROJECT_REQUIRED", "Báo giá cần một dự án");
}

interface Source {
  template: MockQuote;
  customerId: string;
  projectId: string;
  lines: Carried[];
  from: MockRequotedFrom;
}

function fromQuote(id: string): Source {
  const quote = findMockQuote(id) ?? refuseNotFound();
  if (quote.status === "CANCELLED") refused("CANCELLED", `Quote ${quote.quoteNumber} is cancelled`);
  if (quote.status !== "ACCEPTED" && quote.status !== "CONVERTED")
    refused("NOT_ACCEPTED", `Quote ${quote.quoteNumber} is ${quote.status}`);
  if (quote.legacy) refused("SKU_INACTIVE", `Quote ${quote.quoteNumber} was drawn up on blanks`);
  const lines = quote.lines.map((line) => {
    const cartons = line.acceptedCartons ?? line.cartons;
    return { ...line, cartons, agreed: line.acceptedUnitPrice ?? priceFor(line, cartons) };
  });
  return {
    template: quote,
    customerId: quote.customerId,
    projectId: projectOf(quote, quote.customerId),
    lines,
    from: { quoteId: quote.id, orderId: null },
  };
}

function fromOrder(id: string): Source {
  const order = findWf02Order(id) ?? refuseNotFound();
  if (order.status === "CANCELLED") refused("CANCELLED", `Order ${order.orderNumber} is cancelled`);
  const quote = order.sourceQuoteId ? findMockQuote(order.sourceQuoteId) : undefined;
  const template = quote ?? mockQuotes().find((q) => q.customerId === order.customerId);
  if (!template) return refuse(409, "QUOTE_PROJECT_REQUIRED", "Báo giá cần một dự án");
  return {
    template,
    customerId: order.customerId,
    projectId: projectOf(quote, order.customerId),
    lines: order.lines.map((line) => ({ ...line, agreed: line.unitPrice })),
    from: { quoteId: null, orderId: order.orderId },
  };
}

function requote(config: AxiosRequestConfig) {
  const body = bodyOf(config);
  const requestId = text(body.requestId).toLowerCase();
  const fromQuoteId = text(body.fromQuoteId).toLowerCase();
  const fromOrderId = text(body.fromOrderId).toLowerCase();
  if (!isUuidText(requestId) || !fromQuoteId === !fromOrderId)
    refuse(
      400,
      "VALIDATION_FAILED",
      "Name a request id and exactly one source: fromQuoteId or fromOrderId",
    );
  const earlier = requoteOfRequest(requestId);
  if (earlier) {
    const draft = findMockQuote(earlier.quoteId) ?? refuseNotFound();
    if (
      (earlier.from.quoteId ?? "") !== fromQuoteId ||
      (earlier.from.orderId ?? "") !== fromOrderId
    )
      refuse(409, "IDEMPOTENCY_KEY_REUSED", "Mã yêu cầu đã dùng cho việc khác");
    return { quote: quoteView(draft), openedCostRequests: [], belowFloorLines: [], replayed: true };
  }
  const source = fromQuoteId ? fromQuote(fromQuoteId) : fromOrder(fromOrderId);
  const customerId = text(body.customerId).toLowerCase();
  if (customerId && customerId !== source.customerId.toLowerCase())
    refused("OTHER_CUSTOMER", "The source is another customer's");
  const opened: { id: string; sku: string; cartons: number[]; dueAt: string; status: string }[] =
    [];
  const belowFloor: Record<string, unknown>[] = [];
  const lines: MockQuoteLine[] = source.lines.map((line, index) => {
    const reading = mockBandAt(line.sku, line.cartons);
    const priced = reading.band !== null && line.agreed !== null;
    if (!reading.band)
      opened.push({
        id: crypto.randomUUID(),
        sku: line.sku,
        cartons: [line.cartons],
        dueAt: instantFromNow(24),
        status: "OPEN",
      });
    else if (line.agreed !== null && line.agreed < reading.band.floor)
      belowFloor.push({
        lineNo: index + 1,
        sku: line.sku,
        cartons: line.cartons,
        unitPrice: line.agreed,
        floorUnitPrice: reading.band.floor,
        suggestedUnitPrice: reading.band.suggested,
      });
    return {
      id: crypto.randomUUID(),
      lineNo: index + 1,
      sku: line.sku,
      cartons: line.cartons,
      unitsPerCarton: line.unitsPerCarton,
      tiers:
        priced && line.agreed !== null
          ? [{ minQuantity: line.cartons, unitPrice: line.agreed }]
          : [],
      cartonPrice: null,
      taxClass: null,
      taxRate: line.taxRate,
      acceptedCartons: null,
      acceptedUnitPrice: null,
    };
  });
  const draft: MockQuote = {
    ...structuredClone(source.template),
    id: crypto.randomUUID(),
    customerId: source.customerId,
    projectId: source.projectId,
    quoteNumber: nextQuoteNumber(),
    requestId,
    status: "DRAFT",
    revision: 1,
    validUntil: `${addDays(vnDay(), 14)}T16:59:59Z`,
    lines,
    fees: [],
    sentAt: null,
    sentBy: null,
    respondedAt: null,
    respondedBy: null,
    customerFeedback: null,
    cancellationReason: null,
    convertedOrderId: null,
    convertedAt: null,
    history: [],
    createdAt: new Date().toISOString(),
    createdBy: WF02_USERS.sales,
    version: 0,
    priceReviewPending: false,
    priceReviews: [],
    revisionCause: null,
    revisionNote: null,
    legacy: false,
    sourceRequestId: null,
  };
  mockQuotes().push(draft);
  recordRequote(requestId, draft.id, source.from);
  return {
    quote: quoteView(draft),
    openedCostRequests: opened,
    belowFloorLines: belowFloor,
    replayed: false,
  };
}

export function registerCustomerHistoryMockRoutes(): void {
  registerMockRoute(
    "GET",
    "/orders/customer-history/:customerId/margins",
    guarded((config) =>
      permissionGuard(CUSTOMER_HISTORY_PERMISSIONS.marginsRead, () => ok(margins(config))),
    ),
  );
  registerMockRoute(
    "GET",
    "/orders/customer-history/:customerId",
    guarded((config) =>
      permissionGuard(CUSTOMER_HISTORY_PERMISSIONS.read, () => ok(summary(config))),
    ),
  );
  registerMockRoute(
    "POST",
    "/quotes/requotes",
    guarded((config) => permissionGuard(QUOTE_PERMISSIONS.create, () => ok(requote(config)))),
  );
}
