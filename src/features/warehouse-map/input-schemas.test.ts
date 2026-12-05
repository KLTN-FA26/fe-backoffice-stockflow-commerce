import { describe, expect, it } from "vitest";

import { EMPTY_WAREHOUSE_FORM, warehouseCreateSchema, zoneCreateSchema } from "./input-schemas";

const messages = (result: { success: boolean; error?: { issues: { path: PropertyKey[] }[] } }) =>
  (result.error?.issues ?? []).map((issue) => issue.path.join("."));

const warehouse = (overrides: Partial<typeof EMPTY_WAREHOUSE_FORM> = {}) => ({
  ...EMPTY_WAREHOUSE_FORM,
  prefix: "hn",
  name: "Kho Hà Nội",
  address: "Lô CN2, KCN Bắc Thăng Long, Phường Ba Đình, Thành phố Hà Nội",
  latitude: 21.1,
  longitude: 105.8,
  geoSource: "GOONG" as const,
  mapWidth: "60",
  mapHeight: "40,5",
  ...overrides,
});

describe("khai báo kho (RegisterWarehouseRequest)", () => {
  it("hợp lệ: prefix tự viết hoa, dấu phẩy thập phân, địa chỉ hoàn hàng trống → null", () => {
    const out = warehouseCreateSchema.parse(warehouse());
    expect(out).toMatchObject({ prefix: "HN", mapWidth: 60, mapHeight: 40.5, returnAddress: null });
  });

  it("địa chỉ Goong: gửi chữ + toạ độ + nguồn trong cùng thân tạo kho", () => {
    const out = warehouseCreateSchema.parse(warehouse());
    expect(out).toMatchObject({
      address: "Lô CN2, KCN Bắc Thăng Long, Phường Ba Đình, Thành phố Hà Nội",
      latitude: 21.1,
      longitude: 105.8,
      geoSource: "GOONG",
    });
  });

  it("gộp địa chỉ kho 05/12: chưa chọn điểm, điểm ngoài Việt Nam, nguồn lạ, chữ > 500 ký tự bị chặn", () => {
    const none = warehouse({ latitude: Number.NaN, longitude: Number.NaN });
    expect(messages(warehouseCreateSchema.safeParse(none))).toEqual(
      expect.arrayContaining(["latitude", "longitude"]),
    );
    expect(messages(warehouseCreateSchema.safeParse(warehouse({ latitude: 30 })))).toContain(
      "latitude",
    );
    expect(messages(warehouseCreateSchema.safeParse(warehouse({ longitude: 120 })))).toContain(
      "longitude",
    );
    expect(
      messages(warehouseCreateSchema.safeParse({ ...warehouse(), geoSource: "MANUAL" as "GOONG" })),
    ).toContain("geoSource");
    expect(messages(warehouseCreateSchema.safeParse(warehouse({ address: "" })))).toContain(
      "address",
    );
    expect(
      messages(warehouseCreateSchema.safeParse(warehouse({ address: "x".repeat(501) }))),
    ).toContain("address");
  });

  it("BR-10: prefix chỉ A–Z0–9, ≤ 10 ký tự, không có '-'", () => {
    for (const prefix of ["HN-1", "HÀNỘI", "ABCDEFGHIJK", ""]) {
      expect(messages(warehouseCreateSchema.safeParse(warehouse({ prefix })))).toContain("prefix");
    }
  });

  it("khung bản đồ > 0 và tối đa 3 số lẻ (không làm tròn)", () => {
    expect(messages(warehouseCreateSchema.safeParse(warehouse({ mapWidth: "0" })))).toContain(
      "mapWidth",
    );
    expect(messages(warehouseCreateSchema.safeParse(warehouse({ mapHeight: "1.2345" })))).toContain(
      "mapHeight",
    );
  });
});

describe("zone", () => {
  it("tên trùng (không phân biệt hoa thường) và màu sai định dạng bị chặn", () => {
    const schema = zoneCreateSchema(["Khu A - Sofa"]);
    expect(messages(schema.safeParse({ name: "khu a - sofa", color: "" }))).toContain("name");
    expect(messages(schema.safeParse({ name: "Khu C", color: "blue" }))).toContain("color");
    expect(schema.parse({ name: "Khu C", color: "" })).toEqual({ name: "Khu C", color: null });
  });
});
