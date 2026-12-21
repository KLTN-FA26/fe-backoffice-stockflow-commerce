/** Chốt 21/12 cho mock: lịch giao nháp điền sẵn theo yêu cầu xin giá, chỉ khi yêu cầu còn khớp đơn. */
import { beforeEach, describe, expect, it } from "vitest";

import { requestedBatchCountOf, requestedSchedule } from "./mock-contract-requested";
import { mockPricingRequests, newMockPricingRequest } from "./mock-pricing-request-store";
import { mockQuotes, resetQuoteMockStore } from "./mock-quote-store";

import type { Wf02Order } from "./mock-contract-orders";

function orderOf(quoteId: string | null, lines: { sku: string; cartons: number }[]): Wf02Order {
  return {
    orderId: "o-1",
    orderNumber: "DH-20261221-000001",
    customerId: "c-1",
    requestId: "r-1",
    status: "DRAFT",
    holdReason: null,
    lines: lines.map((line, index) => ({
      lineId: `ol-${index + 1}`,
      sku: line.sku,
      cartons: line.cartons,
      unitsPerCarton: 100,
      quantity: line.cartons * 100,
      unitPrice: 1000,
      taxRate: 10,
      requestedDeliveryDate: null,
    })) as Wf02Order["lines"],
    fees: [],
    placedAt: "2026-12-21T00:00:00Z",
    createdBy: "u",
    history: [],
    sourceQuoteId: quoteId,
  };
}

/** The first mock quote drawn from a fresh request of 2 batches (cups 6+4, lids 0+5), the days asked given. */
function quoteFromRequest(): string {
  const request = newMockPricingRequest({
    customerId: "c-1",
    customerName: "Khach",
    source: "QUOTE_REQUEST",
    batchCount: 2,
    deliveryDates: ["2027-01-10", "2027-01-24"],
    lines: [
      { sku: "LY", cartons: 10, batchCartons: [6, 4] },
      { sku: "NAP", cartons: 5, batchCartons: [0, 5] },
    ],
  });
  mockPricingRequests().push(request);
  const quote = mockQuotes()[0];
  if (!quote) throw new Error("Existing seed quote required");
  quote.pricingRequest = {
    id: request.id,
    requestNumber: request.requestNumber,
    revisionNo: 1,
    status: "QUOTED",
  };
  return quote.id;
}

beforeEach(() => resetQuoteMockStore());

describe("mock: lịch giao theo yêu cầu xin giá (chốt 21/12)", () => {
  it("điền sẵn các đợt, số thùng từng dòng, ngày khách xin; trả số đợt của yêu cầu", () => {
    const order = orderOf(quoteFromRequest(), [
      { sku: "LY", cartons: 10 },
      { sku: "NAP", cartons: 5 },
    ]);
    expect(requestedBatchCountOf(order)).toBe(2);
    expect(requestedSchedule(order)).toEqual([
      {
        seq: 1,
        windowStart: "2027-01-10",
        windowEnd: "2027-01-10",
        lines: [{ orderLineId: "ol-1", cartons: 6 }],
      },
      {
        seq: 2,
        windowStart: "2027-01-24",
        windowEnd: "2027-01-24",
        lines: [
          { orderLineId: "ol-1", cartons: 4 },
          { orderLineId: "ol-2", cartons: 5 },
        ],
      },
    ]);
  });

  it("thùng của đơn không còn khớp yêu cầu: không điền (lập như cũ)", () => {
    const order = orderOf(quoteFromRequest(), [
      { sku: "LY", cartons: 12 },
      { sku: "NAP", cartons: 5 },
    ]);
    expect(requestedSchedule(order)).toBeNull();
  });

  it("đơn không từ yêu cầu xin giá: không điền, không số đợt", () => {
    const order = orderOf(null, [{ sku: "LY", cartons: 10 }]);
    expect(requestedSchedule(order)).toBeNull();
    expect(requestedBatchCountOf(order)).toBeNull();
  });
});
