/**
 * Mock routes of P6 through the real adapter: the customer history (BE `CustomerHistoryController`, margins card only for
 * its permission).
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";
import { useAuthStore } from "@/lib/auth/auth-store";

import { getCustomerHistory, getCustomerHistoryMargins } from "@/features/customer-history/api";

import { wf02Orders } from "./mock-contract-orders";
import { activateMockAdapter } from "./mock-adapter";
import { resetQuoteMockStore } from "./mock-quote-store";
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
