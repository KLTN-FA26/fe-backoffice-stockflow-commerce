import { describe, expect, it } from "vitest";

import {
  divisibleCartonPrices,
  formLineAmount,
  formLinePrice,
  unitPriceOfCarton,
  verdictOfCheck,
} from "@/features/quote/carton-price";

describe("giá một thùng (F3)", () => {
  it("quy ra giá một cái khi biết cái / thùng", () => {
    expect(unitPriceOfCarton(1_200_000, 1_000)).toBe(1_200);
    expect(unitPriceOfCarton(1_200_000, null)).toBeNull();
  });

  it("gợi ý hai giá gần nhất chia hết khi giá thùng không chia hết", () => {
    expect(divisibleCartonPrices(1_234_567, 1_000)).toEqual({ lower: 1_234_000, upper: 1_235_000 });
    expect(divisibleCartonPrices(1_200_000, 1_000)).toBeNull();
    // dưới một bội: 0 đ không phải giá
    expect(divisibleCartonPrices(500, 1_000)).toEqual({ lower: null, upper: 1_000 });
    expect(divisibleCartonPrices(1_234, null)).toBeNull();
  });
});

describe("kết luận của BE (ADR-0021)", () => {
  it("trong khung hoặc chưa giá mà có giá vốn → đạt; dưới sàn → cần duyệt; không khung → chưa có giá", () => {
    expect(verdictOfCheck("AT_OR_ABOVE_SUGGESTED")).toBe("ok");
    expect(verdictOfCheck("DISCRETION")).toBe("ok");
    expect(verdictOfCheck("NOT_PRICED")).toBe("ok");
    expect(verdictOfCheck("BELOW_FLOOR")).toBe("needsApproval");
    expect(verdictOfCheck("NO_COST")).toBe("noPrice");
    expect(verdictOfCheck("COST_EXPIRED")).toBe("noPrice");
    expect(verdictOfCheck("BELOW_LOWEST_BREAK")).toBe("noPrice");
    expect(verdictOfCheck("UNKNOWN")).toBe("unknown");
  });
});

describe("dòng trên form", () => {
  it("thành tiền = thùng × giá thùng; dòng cũ theo bậc giá", () => {
    expect(formLineAmount({ cartons: "20", cartonPrice: "1000000", tiers: [] }, 1_000)).toBe(
      20_000_000,
    );
    expect(
      formLineAmount(
        { cartons: "20", cartonPrice: "", tiers: [{ minQuantity: "10", unitPrice: "900" }] },
        1_000,
      ),
    ).toBe(18_000_000);
    expect(formLineAmount({ cartons: "", cartonPrice: "1000000", tiers: [] }, 1_000)).toBeNull();
  });

  it("gửi kiểm giá: thùng nguyên ≥ 1, giá thùng gõ hoặc null khi trống", () => {
    expect(formLinePrice("SKU", { cartons: "20", cartonPrice: "1000000" })).toEqual({
      sku: "SKU",
      cartons: 20,
      cartonPrice: 1_000_000,
    });
    expect(formLinePrice("SKU", { cartons: "20", cartonPrice: "" })).toEqual({
      sku: "SKU",
      cartons: 20,
      cartonPrice: null,
    });
    expect(formLinePrice("SKU", { cartons: "", cartonPrice: "1000000" })).toBeNull();
    expect(formLinePrice("SKU", { cartons: "0", cartonPrice: "1000000" })).toBeNull();
  });
});
