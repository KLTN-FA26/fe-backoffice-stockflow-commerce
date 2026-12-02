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

describe("InventoryItemSummary — hợp đồng BE #555 (dòng thật từ GET /inventory/items)", () => {
  // Dòng chụp từ API thật (kho BDG, 2026-12-01)
  const REAL_ROW = {
    id: "9f92e4e3-1250-932a-8613-6562307b6373",
    sku: "HOPM-MIQ",
    unitOfMeasure: "EACH",
    productId: "fc1ff078-4070-67cb-12d0-41b0a6b69ba8",
    productName: "Hộp giấy đựng bánh in logo",
    variantName: "Hộp giấy đựng bánh in logo - cỡ M - Công ty TNHH Mì Quảng Hội An Xưa",
    variantStatus: "ACTIVE",
    onHand: 10500,
    available: 9900,
    reserved: 0,
    allocated: 0,
    atp: 0,
    onHandCartons: 35,
    availableCartons: 33,
    atpCartons: 0,
    byStatus: { AVAILABLE: 9900, QUARANTINE: 600 },
    warehouses: [{ code: "BDG", name: "Kho Bình Dương", onHand: 10500, atp: 0 }],
    lotCount: 3,
    oldestLotReceivedAt: "2026-11-02T02:00:00Z",
    lastMovementAt: "2026-11-27T03:17:00Z",
    lastOutboundAt: "2026-11-11T01:28:00Z",
  };

  it("parse đủ số tồn, theo trạng thái, kho, lô", () => {
    const row = inventoryItemSummaryDtoSchema.parse(REAL_ROW);
    expect(row.onHand).toBe(10500);
    expect(row.byStatus).toEqual({ AVAILABLE: 9900, QUARANTINE: 600 });
    expect(row.warehouses?.[0]?.code).toBe("BDG");
  });

  it("người không có quyền đọc tồn: BE bỏ mọi field tồn (non_null) → parse được, các số là undefined", () => {
    const row = inventoryItemSummaryDtoSchema.parse({
      id: REAL_ROW.id,
      sku: REAL_ROW.sku,
      unitOfMeasure: REAL_ROW.unitOfMeasure,
      productName: REAL_ROW.productName,
    });
    expect(row.onHand).toBeUndefined();
    expect(row.byStatus).toBeUndefined();
  });
});
