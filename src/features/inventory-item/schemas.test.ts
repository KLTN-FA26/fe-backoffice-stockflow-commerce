import { describe, expect, it } from "vitest";

import { inventoryItemDtoSchema, inventoryItemSummaryDtoSchema } from "./schemas";

/**
 * BE `InventoryItemResponse` sau BE #396 (V20261215000100, docs 01 BR-03) và #490 (Q9): logistics chỉ còn đơn vị
 * tính, mã vạch — số đo là của thùng, cờ xoay là của quy cách gốc.
 */
const dto = (logistics: Record<string, unknown> = {}) => ({
  id: "i1",
  sku: "SKU-1",
  version: 2,
  logistics: { unitOfMeasure: "EACH", barcode: "893", ...logistics },
});

/** 10 trường số đo BE cũ còn trả trước #396 — FE phải chạy được với cả BE cũ lẫn mới. */
const OLD_MEASURES = {
  weightKg: "0.020",
  lengthCm: 10,
  widthCm: 5,
  heightCm: 2,
  packageWeightKg: 1,
  packageLengthCm: 30,
  packageWidthCm: 20,
  packageHeightCm: 10,
  packageCount: 1,
  packSize: 50,
};

describe("inventoryItemDtoSchema (BE InventoryItemResponse)", () => {
  it("BE #396/#490: logistics chỉ có đơn vị tính, mã vạch — parse được, không còn số đo", () => {
    expect(inventoryItemDtoSchema.parse(dto())).toEqual({
      id: "i1",
      sku: "SKU-1",
      version: 2,
      logistics: { unitOfMeasure: "EACH", barcode: "893" },
    });
  });

  it("BE cũ còn trả 10 trường số đo: vẫn parse, bỏ các trường đó", () => {
    const item = inventoryItemDtoSchema.parse(dto(OLD_MEASURES));
    expect(item.logistics).toEqual({ unitOfMeasure: "EACH", barcode: "893" });
  });

  it("BE trước #490 còn trả rotatable: vẫn parse, bỏ trường đó (cờ đọc ở quy cách gốc)", () => {
    const item = inventoryItemDtoSchema.parse(dto({ rotatable: false }));
    expect(item.logistics).toEqual({ unitOfMeasure: "EACH", barcode: "893" });
  });

  it("dòng danh sách chỉ có id, sku, đơn vị tính, mã vạch (BE non_null bỏ mã vạch trống)", () => {
    expect(
      inventoryItemSummaryDtoSchema.parse({ id: "i1", sku: "A", unitOfMeasure: "EACH" }),
    ).toEqual({ id: "i1", sku: "A", unitOfMeasure: "EACH" });
  });
});
