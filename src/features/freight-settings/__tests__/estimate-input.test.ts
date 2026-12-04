import { describe, expect, it } from "vitest";

import { estimateInput, originInput } from "../distance-schemas";
import { estimateForm } from "../estimate-form-schema";
import { choosableBands } from "../selectors";

const form = {
  warehouseId: "",
  bandCode: "A",
  address: "",
  latitude: null,
  longitude: null,
  batches: [
    {
      volumeM3: "",
      cartonLines: [
        { sku: "LY-XANH", cartons: "10" },
        { sku: "LY-TSM", cartons: "20" },
        { sku: "LY-XANH", cartons: "5" },
      ],
    },
  ],
};
describe("estimate input", () => {
  it("several SKU carton lines stay in one delivery batch; no cartons discarded", () => {
    expect(estimateForm.parse({ ...form, warehouseId: "warehouse-1" }).warehouseId).toBe(
      "warehouse-1",
    );
    expect(estimateForm.parse(form).batches).toEqual([
      { volumeM3: null, cartons: { "LY-XANH": 15, "LY-TSM": 20 } },
    ]);
  });
  it("rejects both input modes, missing volume, fractional cartons, and incomplete points", () => {
    expect(
      estimateForm.safeParse({ ...form, batches: [{ ...form.batches[0], volumeM3: "1" }] }).success,
    ).toBe(false);
    expect(
      estimateForm.safeParse({ ...form, batches: [{ volumeM3: "", cartonLines: [] }] }).success,
    ).toBe(false);
    expect(
      estimateForm.safeParse({
        ...form,
        batches: [{ volumeM3: "", cartonLines: [{ sku: "LY-XANH", cartons: "1.2" }] }],
      }).success,
    ).toBe(false);
    const body = estimateForm.parse(form);
    expect(estimateInput.safeParse({ ...body, latitude: 10.8 }).success).toBe(false);
  });
  it("không kho, không mốc → lỗi tiếng Việt ở ô kho (BE: Name the warehouse, or choose a band)", () => {
    const result = estimateForm.safeParse({ ...form, bandCode: "" });
    expect(result.success).toBe(false);
    expect(result.error?.issues.find((issue) => issue.path[0] === "warehouseId")?.message).toBe(
      "Chọn kho xuất phát hoặc chọn mốc khoảng cách.",
    );
    expect(estimateForm.safeParse({ ...form, bandCode: "", warehouseId: "w" }).success).toBe(true);
  });
  it("chỉ mốc chọn tay được: bỏ mốc mở tính tiền theo km vượt", () => {
    expect(
      choosableBands([
        { code: "B1", pricePerExtraKm: null },
        { code: "B3", pricePerExtraKm: 4000 },
      ]).map((band) => band.code),
    ).toEqual(["B1"]);
  });
  it("Goong origin only, coordinates bounded to Vietnam", () => {
    const origin = {
      version: null,
      address: "Kho",
      latitude: 10.8,
      longitude: 106.7,
      geoSource: "GOONG",
    };
    expect(originInput.safeParse(origin).success).toBe(true);
    expect(originInput.safeParse({ ...origin, latitude: 5 }).success).toBe(false);
    expect(originInput.safeParse({ ...origin, geoSource: "MANUAL" }).success).toBe(false);
  });
});
