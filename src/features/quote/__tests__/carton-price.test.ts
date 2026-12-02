import { describe, expect, it } from "vitest";

import {
  cartonPriceVerdict,
  divisibleCartonPrices,
  formLineAmount,
  formLineVerdict,
  referenceCartonPrice,
  unitPriceOfCarton,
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

  it("giá gợi ý theo tham chiếu ở đúng số thùng của dòng (F6)", () => {
    const tiers = [
      { minQuantity: 10, unitPrice: 1_100 },
      { minQuantity: 50, unitPrice: 1_000 },
    ];
    expect(referenceCartonPrice(tiers, 60, 1_000)).toBe(1_000_000);
    expect(referenceCartonPrice(tiers, 20, 1_000)).toBe(1_100_000);
    expect(referenceCartonPrice(tiers, 5, 1_000)).toBeNull();
  });

  it("kiểm giá ở số thùng của dòng: thấp hơn tham chiếu quá ngưỡng thì cần duyệt", () => {
    const references = { own: [{ minQuantity: 10, unitPrice: 1_000 }], standard: undefined };
    expect(cartonPriceVerdict(950_000, 20, 1_000, references, 10)).toBe("ok");
    expect(cartonPriceVerdict(800_000, 20, 1_000, references, 10)).toBe("needsApproval");
    expect(cartonPriceVerdict(800_000, 20, null, references, 10)).toBe("unknown");
  });
});

describe("dòng trên form", () => {
  const references = { own: [{ minQuantity: 1, unitPrice: 1_000 }], standard: undefined };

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

  it("chưa có giá nào thì báo chưa có giá", () => {
    expect(
      formLineVerdict({ cartons: "20", cartonPrice: "", tiers: [] }, 1_000, references, 10),
    ).toBe("noPrice");
    expect(
      formLineVerdict({ cartons: "20", cartonPrice: "1000000", tiers: [] }, 1_000, references, 10),
    ).toBe("ok");
  });
});
