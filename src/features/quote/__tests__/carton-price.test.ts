import { describe, expect, it } from "vitest";

import {
  divisibleCartonPrices,
  formLineAmount,
  formLinePrice,
  lineVerdictOf,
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

  it("dòng cũ nhiều bậc, ô giá trống: gửi các bậc theo giá thùng (BE chỉ đọc các bậc)", () => {
    const line = {
      cartons: "60",
      cartonPrice: "",
      tiers: [{ minQuantity: "20", unitPrice: "900" }],
    };
    expect(formLinePrice("SKU", line, 1_000)).toEqual({
      sku: "SKU",
      cartons: 60,
      cartonPrice: null,
      tiers: [{ cartons: 20, cartonPrice: 900_000 }],
    });
    // Units per carton unknown: the line asks as unpriced, never a guessed carton price.
    expect(formLinePrice("SKU", line, null)).toEqual({
      sku: "SKU",
      cartons: 60,
      cartonPrice: null,
    });
  });

  it("ô giá trống: thành tiền theo giá đề xuất BE sẽ lưu; không có thì chưa tính", () => {
    expect(formLineAmount({ cartons: "20", cartonPrice: "", tiers: [] }, 1_000, 1_250_000)).toBe(
      25_000_000,
    );
    expect(formLineAmount({ cartons: "20", cartonPrice: "", tiers: [] }, 1_000, null)).toBeNull();
    // A typed price wins over the suggestion.
    expect(
      formLineAmount({ cartons: "20", cartonPrice: "1000000", tiers: [] }, 1_000, 1_250_000),
    ).toBe(20_000_000);
  });

  it("kết luận của dòng là bậc xấu nhất", () => {
    expect(lineVerdictOf([{ verdict: "DISCRETION" }, { verdict: "BELOW_FLOOR" }])).toBe(
      "needsApproval",
    );
    expect(lineVerdictOf([{ verdict: "NO_COST" }, { verdict: "AT_OR_ABOVE_SUGGESTED" }])).toBe(
      "noPrice",
    );
    expect(lineVerdictOf([{ verdict: "NOT_PRICED" }])).toBe("ok");
  });
});
