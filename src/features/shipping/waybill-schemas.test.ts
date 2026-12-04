import { describe, expect, it } from "vitest";

import {
  beWaybillImportLineSchema,
  beWaybillImportPageSchema,
  beWaybillImportSchema,
} from "./waybill-schemas";

describe("beWaybillImportLineSchema — một dòng của file", () => {
  it("parse dòng hợp lệ; ô trống của file vắng hết", () => {
    const line = beWaybillImportLineSchema.parse({ line: 2, outcome: "NEW" });
    expect(line).toMatchObject({ line: 2, outcome: "NEW" });
    expect(line.waybillNo).toBeUndefined();
    expect(line.problem).toBeUndefined();
  });

  it("dòng là một lần đặt xe: biển số, tài xế, SĐT, giá và mã vận đơn hệ thống đã cấp; dòng lỗi mang lý do; lý do / kết quả lạ → UNKNOWN", () => {
    const booked = beWaybillImportLineSchema.parse({
      line: 2,
      loadCode: "LD-1",
      waybillNo: "SFC-HAN-261204-007-7",
      vehiclePlate: "51C-1",
      driverName: "An",
      driverPhone: "0903",
      agreedPrice: "1.500.000",
      outcome: "NEW",
    });
    expect(booked).toMatchObject({ agreedPrice: "1.500.000", waybillNo: "SFC-HAN-261204-007-7" });
    const line = beWaybillImportLineSchema.parse({
      line: 3,
      loadCode: "LD-1",
      outcome: "ERROR",
      problem: "INVALID_PRICE",
    });
    expect(line).toMatchObject({ problem: "INVALID_PRICE" });
    expect(line).not.toHaveProperty("holderCode");
    // Lần nhập cũ (trước 04/12/2026) còn lý do của file mã vận đơn
    expect(
      beWaybillImportLineSchema.parse({
        line: 5,
        outcome: "ERROR",
        problem: "DUPLICATE_IN_CARRIER",
      }).problem,
    ).toBe("DUPLICATE_IN_CARRIER");
    const strange = beWaybillImportLineSchema.parse({
      line: 4,
      outcome: "MAYBE",
      problem: "NEW_ONE",
    });
    expect(strange).toMatchObject({ outcome: "UNKNOWN", problem: "UNKNOWN" });
  });

  it("số dòng phải là số nguyên ≥ 1 (dòng tiêu đề là dòng 1)", () => {
    expect(() => beWaybillImportLineSchema.parse({ line: 0, outcome: "NEW" })).toThrow();
    expect(() => beWaybillImportLineSchema.parse({ line: 1.5, outcome: "NEW" })).toThrow();
    expect(() => beWaybillImportLineSchema.parse({ outcome: "NEW" })).toThrow();
  });
});

describe("beWaybillImportSchema — xem trước / kết quả nhập", () => {
  const preview = {
    rowsTotal: 2,
    rowsApplied: 1,
    rowsRejected: 1,
    lines: [
      { line: 2, outcome: "NEW", loadCode: "LD-1", agreedPrice: "1000000" },
      { line: 3, outcome: "ERROR", problem: "LOAD_NOT_FOUND" },
    ],
  };

  it("xem trước không có importId (chưa ghi gì)", () => {
    const parsed = beWaybillImportSchema.parse(preview);
    expect(parsed.importId).toBeUndefined();
    expect(parsed.lines.map((l) => l.outcome)).toEqual(["NEW", "ERROR"]);
    expect(parsed).toMatchObject({ rowsTotal: 2, rowsApplied: 1, rowsRejected: 1 });
  });

  it("kết quả đã nhập có importId, tên file, người tải và thời điểm", () => {
    const parsed = beWaybillImportSchema.parse({
      ...preview,
      importId: "imp-1",
      fileName: "dat-xe.csv",
      uploadedBy: "u1",
      uploadedAt: "2026-11-10T03:00:00Z",
    });
    expect(parsed).toMatchObject({ importId: "imp-1", fileName: "dat-xe.csv" });
  });

  it("thiếu số dòng hoặc mảng dòng → lỗi", () => {
    const { lines: _lines, ...noLines } = preview;
    expect(() => beWaybillImportSchema.parse(noLines)).toThrow();
    const { rowsTotal: _rowsTotal, ...noTotal } = preview;
    expect(() => beWaybillImportSchema.parse(noTotal)).toThrow();
  });
});

describe("beWaybillImportPageSchema — danh sách các lần nhập", () => {
  it("parse trang; importId là bắt buộc ở từng dòng", () => {
    const row = { importId: "imp-1", rowsTotal: 3, rowsApplied: 3, rowsRejected: 0 };
    const page = (items: unknown[]) => ({
      items,
      page: 0,
      size: 15,
      totalElements: items.length,
      totalPages: 1,
      hasNext: false,
      hasPrevious: false,
    });
    expect(beWaybillImportPageSchema.parse(page([row])).items[0]).toMatchObject({
      importId: "imp-1",
      rowsApplied: 3,
    });
    const { importId: _importId, ...noId } = row;
    expect(() => beWaybillImportPageSchema.parse(page([noId]))).toThrow();
  });
});
