/**
 * Mock tiến độ (P8; kế hoạch báo giá 8.1, 8.2):
 *
 * - GET /design-project-quote-requests/:requestId/progress  (BE `QuoteRequestProgressController.staff`,
 *   `sales-quotes:READ`) — bảy bước, suy từ trạng thái thiết kế của yêu cầu mock và báo giá lập từ nó.
 * - GET /fulfillment/orders/:orderId/progress  (BE `OrderProgressController.staff`, `sales-orders:READ`) — mười bước mỗi
 *   đợt, suy từ trạng thái đơn mock và lịch giao mock (cùng nguồn với tab Giao hàng). Đơn nháp: một "đợt" cả đơn, seq 0.
 *
 * Thứ tự kiểm như BE: quyền → tồn tại (404). Bản rút gọn của BE `QuoteRequestProgress` / `OrderProgressSteps`: chỉ đủ để
 * demo mọi trạng thái bước, không thay cho luật của BE.
 */

import { ORDER_PERMISSIONS, QUOTE_PERMISSIONS } from "@/constants";
import { ORDER_PROGRESS_PARTIES, QUOTE_REQUEST_HOLDER_ROLES } from "@/constants/quote-costing";

import { registerMockRoute } from "./mock-adapter";
import { batchesOf, windowInForce } from "./mock-order-delivery-schedule";
import { findMockProject, MOCK_PROJECT_TSM, MOCK_PROJECT_XANH } from "./mock-quote-project";
import { findMockQuote, statusAt } from "./mock-quote-store";
import { fail, ok, pathParams } from "./mock-route-utils";
import { hasMockPermission, mockBatchState } from "./mock-routes-order-schedule";
import { mockProjectRequests } from "./mock-routes-project-quote-requests";
import { backendStatus, findOrder, hasPrintLines, holdOf } from "./mock-routes-orders-store";

import type { AxiosRequestConfig } from "axios";
import type { Order } from "@/lib/mock-data";

/** Holder codes taken from P0's tuples (display values, not role gating: `no-role-gating.test.ts`). */
const [SALES, COORDINATOR, ACCOUNTANT, SALES_MANAGER, CUSTOMER] = QUOTE_REQUEST_HOLDER_ROLES;
const [, , , , , PRODUCER, WAREHOUSE, DRIVER] = ORDER_PROGRESS_PARTIES;

const forbidden = () => fail(403, "FORBIDDEN", "Access denied");
const notFound = () => fail(404, "NOT_FOUND", "Resource not found");

/* ── Quote request: seven steps ─────────────────────────────────────────── */

type State = "DONE" | "CURRENT" | "TODO" | "SKIPPED";
const SENT_OR_LATER = ["SENT", "EXPIRED", "CHANGES_REQUESTED", "ACCEPTED", "CONVERTED"];
const DAY_MS = 86_400_000;

function quoteStep(key: string, state: State, role: string, extra: Record<string, unknown> = {}) {
  return { key, state, holder: { role }, overdue: false, ...extra };
}

function quoteRequestProgress(requestId: string) {
  const request = [MOCK_PROJECT_XANH, MOCK_PROJECT_TSM]
    .filter((projectId) => findMockProject(projectId))
    .flatMap((projectId) => mockProjectRequests(projectId))
    .find((r) => r.id === requestId);
  if (!request) return undefined;
  const lines = request.lines.filter((l) => l.designStatus !== "ARCHIVED");
  const total = lines.length;
  const found = "quoteId" in request ? findMockQuote(String(request.quoteId)) : undefined;
  const status = found ? statusAt(found) : undefined;
  const live = status && status !== "CANCELLED" ? found : undefined;
  const sent = Boolean(live && status && SENT_OR_LATER.includes(status));
  const approved = lines.filter((l) => l.designStatus === "APPROVED").length;
  const allApproved = sent || (total > 0 && approved === total);
  // Mock: a SKU counts as priced once a quote was drawn from the request (no cost sheets in the mock).
  const costed = sent || (allApproved && Boolean(live));
  const reviewing = Boolean(live && status === "DRAFT" && live.priceReviewPending);
  const dueAt = Date.parse(request.requestedAt) + DAY_MS;
  const perDesign = (done: number) => ({ done, total });
  const steps = [
    quoteStep("SALES_REVIEW", allApproved ? "DONE" : "CURRENT", SALES, perDesign(approved)),
    quoteStep("TECHNICAL_REVIEW", allApproved ? "DONE" : "TODO", COORDINATOR, perDesign(approved)),
    costed
      ? quoteStep("COSTING", "DONE", ACCOUNTANT, perDesign(total))
      : quoteStep("COSTING", allApproved ? "CURRENT" : "TODO", ACCOUNTANT, {
          ...perDesign(0),
          ...(allApproved ? { since: request.requestedAt, overdue: Date.now() >= dueAt } : {}),
        }),
    quoteStep("DRAFTING", sent || reviewing ? "DONE" : costed ? "CURRENT" : "TODO", SALES),
    quoteStep(
      "PRICE_REVIEW",
      reviewing ? "CURRENT" : sent ? (live?.priceReviewPending ? "DONE" : "SKIPPED") : "TODO",
      SALES_MANAGER,
    ),
    quoteStep(
      "SENT",
      status === "SENT" || status === "EXPIRED" ? "CURRENT" : sent ? "DONE" : "TODO",
      CUSTOMER,
      { overdue: status === "EXPIRED", ...(live?.sentAt ? { since: live.sentAt } : {}) },
    ),
    quoteStep(
      "CUSTOMER_ANSWER",
      status === "ACCEPTED" || status === "CHANGES_REQUESTED"
        ? "CURRENT"
        : status === "CONVERTED"
          ? "DONE"
          : "TODO",
      SALES,
      status === "ACCEPTED" || status === "CHANGES_REQUESTED" || status === "CONVERTED"
        ? { outcome: status === "CHANGES_REQUESTED" ? "CHANGES_REQUESTED" : "ACCEPTED" }
        : {},
    ),
  ];
  return {
    requestId: request.id,
    requestStatus: request.status,
    quoteId: live?.id ?? null,
    quoteNumber: live?.quoteNumber ?? null,
    quoteStatus: live ? status : null,
    steps,
  };
}

/* ── Order: ten steps per delivery batch ────────────────────────────────── */

const ORDER_STEPS = [
  ["CONTRACT", CUSTOMER],
  ["PAYMENT", CUSTOMER],
  ["PRODUCTION", PRODUCER],
  ["RECEIVING", WAREHOUSE],
  ["PICKING", WAREHOUSE],
  ["CARTON_CHECK", WAREHOUSE],
  ["VEHICLE", WAREHOUSE],
  ["DEPARTED", WAREHOUSE],
  ["IN_TRANSIT", DRIVER],
  ["DELIVERED", DRIVER],
] as const;

/** Index of the step an order status waits on (10 = every step done). */
const REACHED: Record<string, number> = {
  DRAFT: 0,
  PENDING_CONTRACT: 0,
  PENDING_PAYMENT: 1,
  CONFIRMED: 2,
  AWAITING_STOCK: 2,
  IN_PRODUCTION: 2,
  READY_TO_FULFILL: 4,
  PICKING: 4,
  PARTIALLY_FULFILLED: 4,
  PACKED: 6,
  SHIPPED: 8,
  DELIVERY_FAILED: 8,
  RETURNED: 8,
  CANCELLED: 2,
};
const HOLD_HOLDER: Record<string, string> = { CREDIT: ACCOUNTANT, INVENTORY: WAREHOUSE };

function orderSteps(order: Order, reached: number, ended: boolean, expectedAt: string | null) {
  const hold = holdOf(order);
  const printed = hasPrintLines(order);
  return ORDER_STEPS.map(([key, role], index) => {
    const notProduced = !printed && (key === "PRODUCTION" || key === "RECEIVING");
    if (index < reached || (notProduced && index <= reached))
      return { key, state: notProduced ? "SKIPPED" : "DONE", at: order.placedAt };
    if (ended || notProduced) return { key, state: "SKIPPED" };
    if (index > reached)
      return { key, state: "TODO", ...(key === "DELIVERED" && expectedAt ? { expectedAt } : {}) };
    return {
      key,
      state: "CURRENT",
      holder: { role: hold ? (HOLD_HOLDER[hold.reason] ?? SALES) : role },
      ...(hold ? { stuckReason: `HOLD_${hold.reason}` } : {}),
      ...(key === "DELIVERED" && expectedAt ? { expectedAt } : {}),
    };
  });
}

function orderProgress(order: Order) {
  const status = backendStatus(order);
  const effective =
    status === "ON_HOLD" ? (holdOf(order)?.statusBeforeHold ?? "CONFIRMED") : status;
  const reached = REACHED[effective] ?? 10;
  const ended = effective === "CANCELLED";
  const head = { orderId: order.orderId, orderNumber: order.orderNumber, orderStatus: status };
  if (effective === "DRAFT")
    return {
      ...head,
      batches: [{ batchId: null, seq: 0, late: false, steps: orderSteps(order, 0, false, null) }],
    };
  return {
    ...head,
    batches: batchesOf(order).map((batch, index) => {
      const window = windowInForce(order.orderId, batch);
      // A partly fulfilled order delivered its first batch; the rest waits at picking.
      const batchReached = effective === "PARTIALLY_FULFILLED" && index === 0 ? 10 : reached;
      return {
        batchId: batch.batchId,
        seq: batch.seq,
        windowStart: window.start,
        windowEnd: window.end,
        state: mockBatchState(order, batch),
        late: false,
        steps: orderSteps(order, batchReached, ended, window.end),
      };
    }),
  };
}

async function getQuoteRequestProgress(config: AxiosRequestConfig) {
  if (!(await hasMockPermission(QUOTE_PERMISSIONS.read))) return forbidden();
  const progress = quoteRequestProgress(pathParams(config).requestId ?? "");
  return progress ? ok(progress) : notFound();
}

async function getOrderProgress(config: AxiosRequestConfig) {
  if (!(await hasMockPermission(ORDER_PERMISSIONS.read))) return forbidden();
  const order = await findOrder(pathParams(config).orderId ?? "");
  return order ? ok(orderProgress(order)) : notFound();
}

export function registerProgressMockRoutes(): void {
  registerMockRoute(
    "GET",
    "/design-project-quote-requests/:requestId/progress",
    getQuoteRequestProgress,
  );
  registerMockRoute("GET", "/fulfillment/orders/:orderId/progress", getOrderProgress);
}
