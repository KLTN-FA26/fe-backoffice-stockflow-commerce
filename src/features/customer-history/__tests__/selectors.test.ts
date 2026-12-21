import { describe, expect, it } from "vitest";

import { customerHistoryDtoSchema, customerHistoryMarginsDtoSchema } from "../schemas";
import { neverSold, orderSearchHref, saleRows, skuOptions } from "../selectors";

describe("customer history schemas (BE CustomerHistoryResponses)", () => {
  it("Summary: nulls dropped by Jackson parse as null; skus default to []", () => {
    const parsed = customerHistoryDtoSchema.parse({
      customerId: "c",
      completedOrders: 0,
      revenue12m: 0,
      overdueAmount: 0,
      hasOverdue: false,
      failedDeliveries: 0,
      returns: 0,
    });
    expect(parsed).toMatchObject({ firstOrderAt: null, latestOrderAt: null, skus: [] });
    expect(neverSold(parsed)).toBe(true);
  });

  it("Summary refuses a missing figure (contract drift)", () => {
    expect(() => customerHistoryDtoSchema.parse({ customerId: "c" })).toThrow();
  });

  it("Margins flatten SKU by SKU, newest sale first, cost and margin null when not kept", () => {
    const margins = customerHistoryMarginsDtoSchema.parse({
      customerId: "c",
      skus: [
        { sku: "A", sales: [{ orderNumber: "SO-2", soldOn: "2026-11-02", unitPrice: 10 }] },
        { sku: "B", sales: [] },
      ],
    });
    expect(saleRows(margins)).toEqual([
      expect.objectContaining({
        sku: "A",
        orderNumber: "SO-2",
        costAtTheTime: null,
        marginOnPrice: null,
      }),
    ]);
  });
});

describe("selectors", () => {
  it("skuOptions: deduplicated case-insensitively, first spelling kept", () => {
    expect(skuOptions(["ly-a", "LY-B"], ["LY-A", "LY-C"], [" LY-B "])).toEqual([
      "ly-a",
      "LY-B",
      "LY-C",
    ]);
  });

  it("neverSold: false once there is an order or a last sale", () => {
    const base = customerHistoryDtoSchema.parse({
      customerId: "c",
      completedOrders: 1,
      revenue12m: 1,
      overdueAmount: 0,
      hasOverdue: false,
      failedDeliveries: 0,
      returns: 0,
    });
    expect(neverSold(base)).toBe(false);
  });

  it("orderSearchHref: the order list searched by the number", () => {
    expect(orderSearchHref("SO 1")).toBe("/admin/orders?q=SO%201");
  });
});
