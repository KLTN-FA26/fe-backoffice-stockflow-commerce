/**
 * Mock of the quote form's BE answers (package P1, BE PR #680), through real axios and the screen's zod parsers: the
 * price check of a draft (HOP-DONG-API 2026-12-18 §6.8: one price per line by `lineId`, read at the SKU's cartons), a SKU
 * with no cost, the send refused for a break with no cost (409 QUOTE_PRICING_NOT_READY with `details.lines`), and the
 * line's print comparison.
 */

import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { sendQuote } from "@/features/quote/api";
import { checkLinePrices } from "@/features/quote/line-price-check-api";
import { fetchLinePrintComparison } from "@/features/quote/print-comparison-api";
import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";
import { useAuthStore } from "@/lib/auth/auth-store";

import { activateMockAdapter } from "./mock-adapter";
import { dropMockCostSheet, resetMockCosts } from "./mock-cost-store";
import { measuredAt } from "./mock-price-check";
import { mockPricingRequests, seedMockPricingRequests } from "./mock-pricing-request-store";
import { WF02_USERS, XANH_SKU } from "./mock-quote-seed";
import { resetQuoteMockStore } from "./mock-quote-store";
import { drawMockDraft } from "./mock-quote-test-drafts";

const originalAdapter = api.defaults.adapter;

async function errorOf(promise: Promise<unknown>): Promise<ApiError> {
  try {
    await promise;
  } catch (error: unknown) {
    if (error instanceof ApiError) return error;
    throw error;
  }
  throw new Error("Expected request to fail");
}

/** The demo Sales account owns the demo customer's quotes; `USER-SALE-01` holds the SALES_STAFF seed grants (quotes:READ). */
const SALES_STAFF = "USER-SALE-01";

function signInAs(userId: string) {
  useAuthStore.setState({
    user: {
      userId,
      fullName: "Sale demo",
      email: "t@example.com",
      roles: [],
      username: "Sale demo",
      status: "ACTIVE",
      lastLoginAt: null,
      mustChangePassword: false,
    },
    isAuthenticated: true,
    status: "authenticated",
    impersonatedRole: null,
  });
}

beforeAll(async () => {
  // The mock server fails 5% of requests at random: pinned, as in mock-routes-quotes.test.ts.
  vi.spyOn(Math, "random").mockReturnValue(0.05);
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-11-19T03:00:00Z"));
  activateMockAdapter();
  await api.get("/quotes", { params: { page: 0, size: 1 } });
}, 30_000);
beforeEach(() => {
  resetQuoteMockStore();
  resetMockCosts();
  signInAs(WF02_USERS.sales);
});
afterAll(() => {
  api.defaults.adapter = originalAdapter;
  vi.useRealTimers();
  vi.restoreAllMocks();
  resetMockCosts();
});

describe("measuredAt (BE QuoteFloorCheck)", () => {
  it("the charged break is read at the SKU's cartons, every other at its own start", () => {
    expect(measuredAt([20, 50], 50, 60)).toBe(60);
    expect(measuredAt([20, 50], 20, 60)).toBe(20);
    // Below the MOQ no break is charged: each at its own start.
    expect(measuredAt([20, 50], 20, 10)).toBe(20);
  });
});

describe("POST /quotes/price-check", () => {
  beforeEach(() => signInAs(SALES_STAFF));

  /** The line of a drawn draft as the check names it: the request and the line's id. */
  async function checkOf(cartonPrice: number | null) {
    const draft = await drawMockDraft();
    return checkLinePrices({
      pricingRequestId: draft.pricingRequest?.id ?? "",
      lines: [{ lineId: draft.lines[0]?.id ?? "", cartonPrice }],
    });
  }

  it("a blank line reads NOT_PRICED with the band of its cartons, per carton", async () => {
    const answer = await checkOf(null);
    // XANH 884 đ ≥ 50 cartons: floor 973, suggested 1.150 per unit; 1.000 units per carton.
    expect(answer.tiers).toEqual([
      expect.objectContaining({
        lineNo: 1,
        cartons: 60,
        floorCartonPrice: 973_000,
        suggestedCartonPrice: 1_150_000,
        verdict: "NOT_PRICED",
      }),
    ]);
    expect([answer.ready, answer.needsApproval]).toEqual([true, false]);
  });

  it("names the pricing request's own line, as the quote form and the BE do", async () => {
    seedMockPricingRequests();
    const request = mockPricingRequests()[1];
    const lines = (request?.lines ?? []) as { id: string }[];
    const answer = await checkLinePrices({
      pricingRequestId: request?.id ?? "",
      lines: [{ lineId: lines[0]?.id ?? "", cartonPrice: null }],
    });
    expect(answer.tiers).toEqual([
      expect.objectContaining({ lineNo: 1, sku: XANH_SKU, verdict: "NOT_PRICED" }),
    ]);
  });

  it("one price per line, read at the SKU's cartons: below the floor needs approval", async () => {
    const answer = await checkOf(900_000);
    expect(answer.tiers.map((tier) => [tier.cartons, tier.floorCartonPrice, tier.verdict])).toEqual(
      [[60, 973_000, "BELOW_FLOOR"]],
    );
    expect(answer.needsApproval).toBe(true);
  });

  it("a SKU with no cost: NO_COST, no band, not ready", async () => {
    const draft = await drawMockDraft({ lines: [{ sku: XANH_SKU, cartons: 60 }] });
    dropMockCostSheet(XANH_SKU);
    const answer = await checkLinePrices({
      pricingRequestId: draft.pricingRequest?.id ?? "",
      lines: [{ lineId: draft.lines[0]?.id ?? "", cartonPrice: null }],
    });
    expect(answer.tiers[0]).toMatchObject({
      verdict: "NO_COST",
      floorCartonPrice: null,
      suggestedCartonPrice: null,
    });
    expect(answer.ready).toBe(false);
  });
});

describe("POST /quotes/{id}/sending", () => {
  it("a line with no cost refuses the send with QUOTE_PRICING_NOT_READY naming it", async () => {
    dropMockCostSheet(XANH_SKU);
    const draft = await drawMockDraft({ lines: [{ sku: XANH_SKU, cartons: 20 }] });
    const refused = await errorOf(sendQuote({ id: draft.id, version: draft.version }));
    expect([refused.status, refused.code]).toEqual([409, "QUOTE_PRICING_NOT_READY"]);
    expect(refused.details?.lines).toEqual([
      { lineNo: 1, sku: XANH_SKU, cartons: 20, reason: "NO_COST" },
    ]);
  });
});

describe("GET /quotes/lines/print-comparison", () => {
  beforeEach(() => signInAs(SALES_STAFF));

  it("a demo SKU revises nothing: no previous side", async () => {
    const comparison = await fetchLinePrintComparison(XANH_SKU);
    expect(comparison.current.sku).toBe(XANH_SKU);
    expect(comparison.parent).toBeNull();
    expect(comparison.differences).toEqual([]);
  });

  it("an unknown SKU: 404 CUSTOMER_SKU_NOT_FOUND", async () => {
    const error = await errorOf(fetchLinePrintComparison("NO-SUCH-SKU"));
    expect([error.status, error.code]).toEqual([404, "CUSTOMER_SKU_NOT_FOUND"]);
  });
});
