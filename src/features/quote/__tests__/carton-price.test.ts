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
  it("thành tiền = thùng × giá thùng; thiếu số thùng thì chưa tính", () => {
    expect(formLineAmount({ cartons: "20", cartonPrice: "1000000" })).toBe(20_000_000);
    expect(formLineAmount({ cartons: "", cartonPrice: "1000000" })).toBeNull();
  });

  it("gửi kiểm giá theo dòng của yêu cầu giá: giá thùng gõ, hoặc null khi trống", () => {
    expect(formLinePrice("L1", { cartons: "20", cartonPrice: "1000000" })).toEqual({
      lineId: "L1",
      cartonPrice: 1_000_000,
    });
    expect(formLinePrice("L1", { cartons: "20", cartonPrice: "" })).toEqual({
      lineId: "L1",
      cartonPrice: null,
    });
    expect(formLinePrice("L1", { cartonPrice: "0" })).toEqual({ lineId: "L1", cartonPrice: null });
  });

  it("ô giá trống: thành tiền theo giá đề xuất BE sẽ lưu; không có thì chưa tính", () => {
    expect(formLineAmount({ cartons: "20", cartonPrice: "" }, 1_250_000)).toBe(25_000_000);
    expect(formLineAmount({ cartons: "20", cartonPrice: "" }, null)).toBeNull();
    // A typed price wins over the suggestion.
    expect(formLineAmount({ cartons: "20", cartonPrice: "1000000" }, 1_250_000)).toBe(20_000_000);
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
