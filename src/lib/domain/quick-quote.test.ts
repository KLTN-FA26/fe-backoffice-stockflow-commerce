import { describe, expect, it } from "vitest";

import { quickQuoteDesigns, quickQuoteDraft } from "./quick-quote";

describe("quick quote navigation data", () => {
  const designs = [{ id: "d1", name: "Ly", customerSku: "SKU" }];
  it("uses approved designs of the selected project only", () => {
    expect(
      quickQuoteDesigns(
        [
          {
            id: "p1",
            approvedDesigns: [...designs, { id: "d2", name: "Chưa có SKU", customerSku: null }],
          },
        ],
        "p1",
      ),
    ).toEqual(designs);
    expect(quickQuoteDesigns([{ id: "p1", approvedDesigns: designs }], "other")).toEqual([]);
  });
  it.each(["-1", "1.5", "abc"])("refuses invalid cartons %s", (cartons) => {
    expect(quickQuoteDraft("c", "p", designs, { d1: cartons }).success).toBe(false);
  });
  it("keeps the SKUs with a carton count, and needs one at least", () => {
    const draft = quickQuoteDraft("c", "p", designs, { d1: "12" });
    expect(draft.success && draft.data.lines).toEqual([{ sku: "SKU", cartons: 12 }]);
    expect(quickQuoteDraft("c", "p", designs, {}).success).toBe(false);
  });
});
