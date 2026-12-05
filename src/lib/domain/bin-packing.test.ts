import { describe, expect, it } from "vitest";

import { BIN_PACKING_FIXTURE } from "@/test/bin-packing";

import { beBinPackingSchema, binPackingFits, binSizeMm } from "./bin-packing";

describe("beBinPackingSchema (BE BinPackingResponse)", () => {
  it("parses the response shape", () => {
    const packing = beBinPackingSchema.parse(BIN_PACKING_FIXTURE);
    expect(packing.placed).toHaveLength(2);
    expect(packing.left[0].reason).toBe("NO_SPACE");
  });

  it("reads a legacy bin without a height and a bin read alone without refusal", () => {
    const packing = beBinPackingSchema.parse({
      ...BIN_PACKING_FIXTURE,
      heightM: undefined,
      refusal: undefined,
      fits: true,
    });
    expect(binSizeMm(packing)).toEqual({ widthMm: 1200, lengthMm: 800, heightMm: null });
    expect(binPackingFits(packing)).toBe(true);
  });

  it("rejects an unknown kind", () => {
    expect(() =>
      beBinPackingSchema.parse({
        ...BIN_PACKING_FIXTURE,
        left: [{ lpn: "X", kind: "OTHER", reason: "NO_SPACE" }],
      }),
    ).toThrow();
  });
});

describe("binPackingFits — 05 BR-03 (2026-12-04): lọt = xếp được và không bị từ chối", () => {
  it("a refusal (weight) fails even when every carton was placed", () => {
    const packing = beBinPackingSchema.parse({ ...BIN_PACKING_FIXTURE, fits: true, left: [] });
    expect(binPackingFits(packing)).toBe(false);
  });

  it("an undrawable bin limits nothing and has no size", () => {
    const packing = beBinPackingSchema.parse({
      locationCode: "X",
      drawable: false,
      fits: true,
      placed: [],
      left: [],
    });
    expect(binPackingFits(packing)).toBe(true);
    expect(binSizeMm(packing)).toBeNull();
  });
});
