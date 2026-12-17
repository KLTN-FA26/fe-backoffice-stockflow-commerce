/**
 * Mock routes of P6 through the real adapter: the customer history (BE `CustomerHistoryController`, margins card only for
 * its permission) and "Báo giá lại" (BE `RequoteService`: refusals, the new draft naming its source, a replayed id).
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";
import { useAuthStore } from "@/lib/auth/auth-store";
import { requote } from "@/lib/references/requote";

import { getCustomerHistory, getCustomerHistoryMargins } from "@/features/customer-history/api";
import { getQuote } from "@/features/quote/api";

import { wf02Orders } from "./mock-contract-orders";
import { activateMockAdapter } from "./mock-adapter";
import { resetQuoteMockStore, mockQuotes } from "./mock-quote-store";
import { WF02_DEMO_CUSTOMER_ID } from "./mock-quote-seed";
import { resetRequoteMockStore } from "./mock-requote-store";

const originalAdapter = api.defaults.adapter;

function signIn(userId: string) {
  useAuthStore.setState({
    user: {
      userId,
      fullName: "T",
      email: "t@t.vn",
      roles: [],
      username: "t",
      status: "ACTIVE",
      lastLoginAt: null,
      mustChangePassword: false,
    },
    isAuthenticated: true,
    status: "authenticated",
  });
}

async function errorOf(promise: Promise<unknown>): Promise<ApiError> {
  try {
    await promise;
  } catch (error: unknown) {
    if (error instanceof ApiError) return error;
    throw error;
  }
  throw new Error("Expected request to fail");
}

beforeAll(() => {
  // The mock adapter fails a request at random unless Math.random is pinned (as the other mock route tests do)
  vi.spyOn(Math, "random").mockReturnValue(0.05);
  activateMockAdapter();
});
beforeEach(() => {
  resetQuoteMockStore();
  resetRequoteMockStore();
  signIn("USER-SALE-01");
});
afterAll(() => {
  api.defaults.adapter = originalAdapter;
  vi.restoreAllMocks();
  useAuthStore.setState({ user: null });
});

const order = () => {
  const found = wf02Orders().find(
    (o) => o.status !== "CANCELLED" && o.customerId === WF02_DEMO_CUSTOMER_ID,
  );
  if (!found) throw new Error("no WF-02 order");
  return found;
};
const quoteIn = (statuses: string[]) => {
  const found = mockQuotes().find((q) => statuses.includes(q.status) && !q.legacy);
  if (!found) throw new Error(`no ${statuses.join("/")} quote`);
  return found;
};

describe("GET /orders/customer-history/{id}", () => {
  it("the summary parses with the FE schema; a SKU asked is answered even if never sold", async () => {
    const history = await getCustomerHistory(order().customerId, ["NEVER-SOLD"]);
    expect(history.skus).toEqual([
      expect.objectContaining({ sku: "NEVER-SOLD", lastSoldUnitPrice: null }),
    ]);
  });

  it("margins: 403 for Sales Staff, answered for the admin", async () => {
    expect(await errorOf(getCustomerHistoryMargins(order().customerId, []))).toMatchObject({
      status: 403,
    });
    signIn("USER-ADMIN-01");
    const margins = await getCustomerHistoryMargins(order().customerId, []);
    expect(margins.customerId).toBe(order().customerId);
  });
});

describe("POST /quotes/requotes", () => {
  it("from an order: a new DRAFT naming the order; the same request id answers it again (replayed)", async () => {
    const source = order();
    const requestId = crypto.randomUUID();
    const first = await requote({ source: { kind: "order", orderId: source.orderId }, requestId });
    expect(first.replayed).toBe(false);
    const draft = await getQuote(first.quote.id);
    expect(draft).toMatchObject({ status: "DRAFT", requotedFrom: { orderId: source.orderId } });
    const again = await requote({ source: { kind: "order", orderId: source.orderId }, requestId });
    expect([again.quote.id, again.replayed]).toEqual([first.quote.id, true]);
  });

  it("a DRAFT quote: 409 NOT_ACCEPTED; another customer: 409 OTHER_CUSTOMER", async () => {
    const draft = quoteIn(["DRAFT"]);
    expect(
      await errorOf(
        requote({ source: { kind: "quote", quoteId: draft.id }, requestId: crypto.randomUUID() }),
      ),
    ).toMatchObject({
      status: 409,
      code: "REQUOTE_SOURCE_INVALID",
      details: { reason: "NOT_ACCEPTED" },
    });
    const source = order();
    expect(
      await errorOf(
        requote({
          source: { kind: "order", orderId: source.orderId },
          requestId: crypto.randomUUID(),
          customerId: "00000000-0000-4000-8000-000000000000",
        }),
      ),
    ).toMatchObject({ details: { reason: "OTHER_CUSTOMER" } });
  });

  it("without sales-quotes:CREATE: 403", async () => {
    signIn("USER-WH-01");
    expect(
      await errorOf(
        requote({
          source: { kind: "order", orderId: order().orderId },
          requestId: crypto.randomUUID(),
        }),
      ),
    ).toMatchObject({ status: 403 });
  });
});
