import { beforeEach, describe, expect, it } from "vitest";

import { contractCreditReviewDtoSchema } from "@/features/order/contract-credit-review-schemas";
import { salesContractDtoSchema } from "@/features/order/sales-contract-schemas";

import { mockCreditRow, requestMockCredit } from "./mock-contract-credit";
import { requireNoMockMergeAsk } from "./mock-contract-merge";
import { findWf02Order, resetWf02OrderMockStore } from "./mock-contract-orders";
import { contractView, mockContracts, resetContractMockStore } from "./mock-contract-store";
import { addMockMergeAsk, resetQuoteAmendmentMockStore } from "./mock-quote-amendment-store";
import { mockQuotes } from "./mock-quote-store";

beforeEach(() => {
  resetWf02OrderMockStore();
  resetContractMockStore();
  resetQuoteAmendmentMockStore();
});

describe("final backend mock contract shapes", () => {
  it("derives merge flags and 409 details from the source quote's asks", () => {
    const contract = mockContracts()[0];
    const quote = mockQuotes()[0];
    if (!contract || !quote) throw new Error("Existing seed required");
    const order = findWf02Order(contract.orderId);
    if (!order) throw new Error("Existing order required");
    order.sourceQuoteId = quote.id;
    order.sourceQuoteNumber = quote.quoteNumber;
    addMockMergeAsk({
      requestId: "request",
      quoteId: quote.id,
      requestedAt: "2026-12-04T00:00:00Z",
      lines: [],
    });
    const view = salesContractDtoSchema.parse(contractView(contract, order));
    expect(view.mergeAskPending).toBe(true);
    expect(view.canSign).toBe(false);
    expect(() => requireNoMockMergeAsk(order.orderId)).toThrow();
  });
  it("credit review queue exposes the supplement field using the BE shape", () => {
    const contract = mockContracts()[0];
    if (!contract) throw new Error("Existing contract required");
    requestMockCredit(contract, {
      outcome: "OVER_LIMIT",
      creditLimit: 100,
      exposure: 100,
      afterDelivery: 100,
    });
    const row = contractCreditReviewDtoSchema.parse(mockCreditRow(contract));
    expect(row.openSupplement).toBeNull();
    expect(row.contractVersion).toBe(contract.version);
  });
});
