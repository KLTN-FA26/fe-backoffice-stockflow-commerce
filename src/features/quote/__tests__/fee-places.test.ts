import { describe, expect, it } from "vitest";

import { feePlaces } from "../fee-places";

describe("feePlaces", () => {
  const lines = [{ sku: "A" }, { sku: " b " }, { sku: "A" }];

  it("puts each fee under the first line of its SKU, whatever the case", () => {
    const { ofLine, rest } = feePlaces(lines, [{ sku: "B" }, { sku: "a" }, { sku: "A" }]);
    expect([...ofLine]).toEqual([
      [1, [0]],
      [0, [1, 2]],
    ]);
    expect(rest).toEqual([]);
  });

  it("keeps a fee of no line: a SKU off the quote, or a fee of the whole order", () => {
    const { ofLine, rest } = feePlaces(lines, [{ sku: "C" }, { sku: null }, {}]);
    expect(ofLine.size).toBe(0);
    expect(rest).toEqual([0, 1, 2]);
  });

  it("a line with no SKU takes no fee", () => {
    expect(feePlaces([{ sku: "" }], [{ sku: "" }]).rest).toEqual([0]);
  });
});
