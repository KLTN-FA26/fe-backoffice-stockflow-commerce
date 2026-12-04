import { describe, expect, it } from "vitest";

import { parseQuickQuote, quickQuoteDesigns, quickQuoteDraft } from "./quick-quote";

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
  it("parses prefill and rejects malformed URL data", () => {
    const draft = quickQuoteDraft("c", "p", designs, { d1: "12" });
    expect(draft.success && parseQuickQuote(JSON.stringify(draft.data))?.lines).toEqual([
      { sku: "SKU", cartons: 12 },
    ]);
    expect(parseQuickQuote("{broken")).toBeUndefined();
    expect(
      parseQuickQuote(JSON.stringify({ customerId: "c", projectId: "p", lines: [] })),
    ).toBeUndefined();
  });
});
