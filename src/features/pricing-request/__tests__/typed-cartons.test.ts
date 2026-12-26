/** Cartons typed in the chat's quick quote start the create form, whatever the prefill says. */

import { describe, expect, it } from "vitest";

import { formFromRequest } from "../selectors";
import { typedCartons, withTypedCartons } from "../typed-cartons";
import { pricingRequest } from "./fixtures";

const form = () => formFromRequest(pricingRequest());

describe("typedCartons", () => {
  it("số thứ n là của SKU thứ n", () => {
    expect([...typedCartons(["LY-12OZ", "LY-16OZ"], ["12", "30"])]).toEqual([
      ["LY-12OZ", 12],
      ["LY-16OZ", 30],
    ]);
  });

  it("cùng một SKU hai lần là một dòng của form: cộng lại", () => {
    expect(typedCartons(["LY-12OZ", "LY-12OZ"], ["12", "30"]).get("LY-12OZ")).toBe(42);
  });

  it("hai danh sách lệch nhau hoặc không có số thùng: không đoán", () => {
    expect(typedCartons(["LY-12OZ", "LY-16OZ"], ["12"]).size).toBe(0);
    expect(typedCartons(["LY-12OZ"], []).size).toBe(0);
  });

  it("chữ, số âm, số lẻ, số không trong địa chỉ bị bỏ, không thành số thùng", () => {
    for (const value of ["abc", "-5", "1.5", "0", "", "1e400"])
      expect(typedCartons(["LY-12OZ"], [value]).size).toBe(0);
  });
});

describe("withTypedCartons", () => {
  it("dòng có số đã gõ lấy số đó và chia lại theo số đợt; form còn lại giữ nguyên", () => {
    const base = form();
    const next = withTypedCartons(base, new Map([["LY-12OZ", 25]]));
    expect(next.lines[0]).toMatchObject({ cartons: 25, batchCartons: [13, 12] });
    expect({ ...next, lines: [] }).toEqual({ ...base, lines: [] });
  });

  it("dòng không ai gõ số giữ số của gợi ý, cả cách chia đợt", () => {
    const base = form();
    expect(withTypedCartons(base, new Map([["LY-KHAC", 25]])).lines[0]).toBe(base.lines[0]);
    const same = new Map([["LY-12OZ", base.lines[0]?.cartons ?? 0]]);
    expect(withTypedCartons(base, same).lines[0]).toBe(base.lines[0]);
  });

  it("không có số nào thì form không đổi", () => {
    const base = form();
    expect(withTypedCartons(base, new Map())).toBe(base);
  });
});
