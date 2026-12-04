/** Pricing round 2 item 5 in the mock, as BE `QuoteRequests.Line`: 0 removes an agreed surcharge only on an amending line. */
import { describe, expect, it } from "vitest";

import { readCartonSurcharge } from "./mock-quote-surcharge";

import type { MockFieldError } from "./mock-quote-refusal";

const read = (line: Record<string, unknown>) => {
  const errors: MockFieldError[] = [];
  const surcharge = readCartonSurcharge(line, 0, errors);
  return { surcharge, fields: errors.map((e) => e.field) };
};

describe("readCartonSurcharge", () => {
  it("0 không lý do trên dòng sửa đơn → bỏ phụ phí, không lỗi", () => {
    expect(read({ cartonSurchargePerCarton: 0, amendsOrderLineId: "ol-1" })).toEqual({
      surcharge: { cartonSurchargePerCarton: null, cartonSurchargeReason: null },
      fields: [],
    });
  });

  it("0 trên dòng thường, hoặc 0 kèm lý do → 400 ở cartonSurchargePerCarton", () => {
    expect(read({ cartonSurchargePerCarton: 0 }).fields).toContain(
      "lines[0].cartonSurchargePerCarton",
    );
    expect(
      read({ cartonSurchargePerCarton: 0, cartonSurchargeReason: "x", amendsOrderLineId: "ol-1" })
        .fields,
    ).toContain("lines[0].cartonSurchargePerCarton");
  });

  it("phụ phí kèm lý do giữ nguyên", () => {
    expect(read({ cartonSurchargePerCarton: 1500, cartonSurchargeReason: "Ít thùng" })).toEqual({
      surcharge: { cartonSurchargePerCarton: 1500, cartonSurchargeReason: "Ít thùng" },
      fields: [],
    });
  });
});
