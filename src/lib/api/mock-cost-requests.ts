/**
 * Mock "Chờ giá vốn" requests (BE `CostRequestService`). A request carries no cost, so it is not part of
 * `mock-cost-store.ts`, which the price check reads; what a request still misses is worked out from that store at read
 * time (`mock-cost-sheet-views.ts` `missingOf`). Seeded lazily: the quote request id comes from a module that imports
 * the cost store itself.
 *
 * Seed: XANH asked at 10 cartons by quote request `MOCK_REQUEST_XANH_MAIN` (below its lowest break, 20, so missing),
 * and the revision SKU asked at 10 by Sales (the queue's "So sánh").
 */

import { XANH_REVISION_SKU } from "./mock-cost-store";
import { vnInstantDaysAgo, XANH_SKU } from "./mock-quote-seed";
import { MOCK_REQUEST_XANH_MAIN } from "./mock-routes-project-quote-requests";

export interface MockCostRequestSource {
  id: string;
  kind: "QUOTE_REQUEST" | "SALES_ASK" | "REQUOTE" | "MERGE_ASK";
  quoteRequestId: string | null;
  quoteId: string | null;
  cartons: number[];
  requestedAt: string;
  requestedByName: string | null;
}

export interface MockCostRequest {
  id: string;
  sku: string;
  cartons: number[];
  sources: MockCostRequestSource[];
  openedAt: string;
  status: "OPEN" | "FULFILLED" | "CANCELLED";
  cancelKind: string | null;
  cancelReason: string | null;
  fulfilledAt: string | null;
  cancelledAt: string | null;
  version: number;
}

const open = (
  id: string,
  sku: string,
  source: Omit<MockCostRequestSource, "id" | "requestedAt">,
): MockCostRequest => {
  const at = vnInstantDaysAgo(1, "09:30");
  return {
    id,
    sku,
    cartons: source.cartons,
    sources: [{ ...source, id: id.replace("a73", "a74"), requestedAt: at }],
    openedAt: at,
    status: "OPEN",
    cancelKind: null,
    cancelReason: null,
    fulfilledAt: null,
    cancelledAt: null,
    version: 0,
  };
};

const seed = (): MockCostRequest[] => [
  open("a7300000-0000-4000-8000-000000000001", XANH_SKU, {
    kind: "QUOTE_REQUEST",
    quoteRequestId: MOCK_REQUEST_XANH_MAIN,
    quoteId: null,
    cartons: [10],
    requestedByName: null,
  }),
  open("a7300000-0000-4000-8000-000000000002", XANH_REVISION_SKU.sku, {
    kind: "SALES_ASK",
    quoteRequestId: null,
    quoteId: null,
    cartons: [10],
    requestedByName: "Sale demo",
  }),
];

let requests: MockCostRequest[] | null = null;

/** The requests, seeded on first use (mutable: the routes write them in place). */
export function mockCostRequests(): MockCostRequest[] {
  requests ??= seed();
  return requests;
}

/** Back to the seed (tests). */
export function resetMockCostRequests(): void {
  requests = null;
}

/** ASSUMPTION (mock): the name the identity mock would give the Accountant who saved a sheet. */
export const ACCOUNTANT_NAME = "Kế toán demo";
