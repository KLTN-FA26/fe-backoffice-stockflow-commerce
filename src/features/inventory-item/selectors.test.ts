import { describe, expect, it } from "vitest";

import { logisticsToForm } from "./selectors";

describe("logisticsToForm", () => {
  it("mã vạch null / vắng thành chuỗi rỗng, giữ đơn vị tính", () => {
    expect(logisticsToForm({ unitOfMeasure: "EACH", barcode: null })).toEqual({
      unitOfMeasure: "EACH",
      barcode: "",
    });
    expect(logisticsToForm({ unitOfMeasure: "PCS", barcode: "893" })).toEqual({
      unitOfMeasure: "PCS",
      barcode: "893",
    });
  });
});
