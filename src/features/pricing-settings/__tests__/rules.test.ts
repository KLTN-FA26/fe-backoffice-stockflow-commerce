import { describe, expect, it } from "vitest";

import { PRICING_LABELS as L } from "@/constants/labels-pricing-settings";
import { PRICING_SETTINGS_PERMISSIONS as P } from "@/constants/pricing-settings";

import { pricingActions } from "../lifecycle";
import { plateFeeDto, thresholdDto } from "../schemas";
import { plateProduct } from "../selectors";

describe("pricing boundaries", () => {
  it("READ and UPDATE remain independent; no role-name checks", () => {
    expect(pricingActions(() => false)).toEqual({ read: false, edit: false });
    expect(pricingActions((p) => p === P.update)).toEqual({ read: false, edit: false });
    expect(pricingActions((p) => p === P.read)).toEqual({ read: true, edit: false });
    expect(pricingActions(() => true)).toEqual({ read: true, edit: true });
  });
  it("response contracts reject unknown fields and missing required values", () => {
    expect(
      thresholdDto.safeParse({ thresholdPercent: 10, version: 0, unexpected: true }).success,
    ).toBe(false);
    expect(plateFeeDto.safeParse({ id: "p1", amount: 0 }).success).toBe(false);
  });
  it("product display prefers the actual name then code, without exposing an ID", () => {
    const row = plateFeeDto.parse({
      id: "p1",
      productId: "product-id",
      productName: "Ly giấy",
      productCode: "LYGIAY",
      amount: 0,
      version: 0,
      updatedAt: "2026-12-03T00:00:00Z",
    });
    expect(plateProduct(row)).toBe("Ly giấy");
    expect(plateProduct({ ...row, productName: null })).toBe("LYGIAY");
    expect(plateProduct({ ...row, productName: null, productCode: null })).toBe(L.productUnknown);
    expect(plateProduct({ ...row, productId: null, productName: null, productCode: null })).toBe(
      L.allProducts,
    );
  });
});
