/**
 * "Báo giá lại" data layer (BE `RequoteRequest` / `RequoteResponse`, 409 REQUOTE_SOURCE_INVALID): the body carries only
 * what the BE reads; one BE answer parses with both the action's schema and the quote feature's full
 * `requoteResponseSchema`; the refusal's reason and SKUs are read from `details`.
 */
import { describe, expect, it, vi, afterEach } from "vitest";

import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";
import { requoteResponseSchema } from "@/features/quote/schemas";
import { QUOTE_DRAFT_PLATE_UNPRICED } from "@/features/quote/__fixtures__/quote-ds02";

import { requote, requoteBody, requoteRefusalOf } from "../requote";

afterEach(() => vi.restoreAllMocks());

/** A BE answer as Jackson writes it (nulls dropped). */
const ANSWER = {
  quote: { ...QUOTE_DRAFT_PLATE_UNPRICED, requotedFrom: { orderId: "o-1" } },
  openedCostRequests: [
    { id: "c-1", sku: "LY-A", cartons: [20, 50], dueAt: "2026-12-19T03:00:00Z", status: "OPEN" },
  ],
  belowFloorLines: [
    {
      lineNo: 1,
      sku: "LY-B",
      cartons: 30,
      unitPrice: 900,
      floorUnitPrice: 950,
      suggestedUnitPrice: 1100,
    },
  ],
  replayed: false,
};

describe("requoteBody", () => {
  it("a quote source: fromQuoteId, requestId, customerId", () => {
    expect(
      requoteBody({
        source: { kind: "quote", quoteId: "q-1" },
        requestId: "r-1",
        customerId: "c-1",
      }),
    ).toEqual({ fromQuoteId: "q-1", requestId: "r-1", customerId: "c-1" });
  });

  it("an order source without a known customer: no customerId, never both sources", () => {
    expect(
      requoteBody({
        source: { kind: "order", orderId: "o-1" },
        requestId: "r-1",
        customerId: null,
      }),
    ).toEqual({
      fromOrderId: "o-1",
      requestId: "r-1",
    });
  });
});

describe("requote answer", () => {
  it("parses with the action schema and with the quote feature's full schema", async () => {
    vi.spyOn(api, "post").mockResolvedValue({ data: ANSWER });
    const outcome = await requote({ source: { kind: "order", orderId: "o-1" }, requestId: "r-1" });
    expect(outcome.quote.quoteNumber).toBe(QUOTE_DRAFT_PLATE_UNPRICED.quoteNumber);
    expect(outcome.openedCostRequests[0]?.cartons).toEqual([20, 50]);
    expect(outcome.belowFloorLines[0]?.floorUnitPrice).toBe(950);
    const full = requoteResponseSchema.parse(ANSWER);
    expect(full.quote.requotedFrom?.orderId).toBe("o-1");
    expect(full.openedCostRequests).toHaveLength(1);
  });

  it("a replay with nothing opened: empty lists by default", async () => {
    vi.spyOn(api, "post").mockResolvedValue({ data: { quote: ANSWER.quote, replayed: true } });
    const outcome = await requote({ source: { kind: "quote", quoteId: "q-1" }, requestId: "r-1" });
    expect(outcome).toMatchObject({ openedCostRequests: [], belowFloorLines: [], replayed: true });
  });
});

describe("requoteRefusalOf", () => {
  const error = (code: string, details?: Record<string, unknown>) =>
    new ApiError(409, code, "m", undefined, undefined, undefined, undefined, details);

  it("SKU_INACTIVE with the SKUs", () => {
    expect(
      requoteRefusalOf(error("REQUOTE_SOURCE_INVALID", { reason: "SKU_INACTIVE", skus: ["A", 3] })),
    ).toEqual({
      reason: "SKU_INACTIVE",
      skus: ["A"],
    });
  });

  it("an unknown reason: refused, reason null", () => {
    expect(requoteRefusalOf(error("REQUOTE_SOURCE_INVALID", { reason: "NEW" }))?.reason).toBeNull();
  });

  it("another error: null", () => {
    expect(requoteRefusalOf(error("QUOTE_PROJECT_REQUIRED"))).toBeNull();
    expect(requoteRefusalOf(new Error("x"))).toBeNull();
  });
});
