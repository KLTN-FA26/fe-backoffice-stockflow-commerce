import { describe, expect, it } from "vitest";

import { chargedLessCost } from "./freight-margin";

describe("chargedLessCost (vòng kiểm 3 — M3)", () => {
  it("thu 3.200.000, chi xe ước tính 2.600.000 → 600.000 (khác chênh lệch so với ngân sách 340.000)", () => {
    expect(chargedLessCost({ shippingFeeCharged: 3_200_000, vehicleCost: 2_600_000 })).toBe(
      600_000,
    );
  });
  it("thiếu một số → null, không đoán", () => {
    expect(chargedLessCost({ shippingFeeCharged: 3_200_000, vehicleCost: null })).toBeNull();
    expect(chargedLessCost({ shippingFeeCharged: null, vehicleCost: 1 })).toBeNull();
  });
});
