import { describe, expect, it } from "vitest";

import { apiVehicleType } from "./__fixtures__/vehicle-type";
import {
  compareVehicleTypeRows,
  formatDoorMm,
  formatInnerSizeMm,
  formatMetres,
  formatPayload,
  isValidDimensionMm,
  formatVolume,
  sortVehicleTypeRows,
  volumeM3,
} from "./selectors";

describe("hiển thị kích thước và thể tích", () => {
  it("mm → m (3 số lẻ) cho dòng quy đổi dưới ô nhập; bảng hiện mm có dấu chấm, đơn vị ở tiêu đề cột", () => {
    expect(formatMetres(5898)).toBe("5,898");
    expect(formatInnerSizeMm(apiVehicleType())).toBe("5.898 × 2.352 × 2.393");
  });

  it("thể tích m³ = D × R × C / 1e9 (20DC ≈ 33,20 m³)", () => {
    const volume = volumeM3(5898, 2352, 2393);
    expect(volume).toBeCloseTo(33.197, 2);
    expect(formatVolume(volume ?? 0)).toBe("33,20 m³");
    expect(volumeM3(1000, 1000, 1000)).toBe(1);
  });

  it("thiếu hoặc không hợp lệ → null (chưa đủ để xem trước)", () => {
    expect(volumeM3(undefined, 1000, 1000)).toBeNull();
    expect(volumeM3(1000, 0, 1000)).toBeNull();
    expect(volumeM3(1000, 1000, -5)).toBeNull();
    expect(volumeM3(Number.NaN, 1, 1)).toBeNull();
  });

  it("ngoài giới hạn BE (1..30.000 mm, số nguyên) → null, không hiện thể tích vô nghĩa", () => {
    // Cả ba cạnh quá lớn từng cho ra "20.166.048.604.820,16 m³"
    expect(volumeM3(2_716_000_000, 2_352_000_000, 3_157_000_000)).toBeNull();
    expect(volumeM3(30_001, 2352, 2393)).toBeNull();
    expect(volumeM3(5898.5, 2352, 2393)).toBeNull();
    expect(volumeM3(30_000, 30_000, 30_000)).toBe(27_000);
    expect(isValidDimensionMm(1)).toBe(true);
    expect(isValidDimensionMm(0)).toBe(false);
  });

  it("tải trọng kèm đơn vị", () => {
    expect(formatPayload(28200)).toBe("28.200 kg");
    expect(formatPayload(1250.5)).toBe("1.250,5 kg");
  });
});

describe("formatDoorMm — cửa thùng trên bảng", () => {
  it("đủ hai phía: rộng × cao bằng mm, dấu chấm hàng nghìn như kích thước", () => {
    expect(formatDoorMm(apiVehicleType())).toBe("2.340 × 2.280");
  });
  it("không giới hạn cửa (null hoặc vắng): '—'", () => {
    expect(formatDoorMm({ doorWidthMm: null, doorHeightMm: null })).toBe("—");
    expect(formatDoorMm({})).toBe("—");
  });
  it("chỉ một phía: phía còn lại là '—'", () => {
    expect(formatDoorMm({ doorWidthMm: 1500, doorHeightMm: null })).toBe("1.500 × —");
    expect(formatDoorMm({ doorHeightMm: 1900 })).toBe("— × 1.900");
  });
});

describe("thứ tự danh sách loại xe (WF04 UI audit D3-62)", () => {
  const row = (code: string, kind: string, maxPayloadKg: number) => ({ code, kind, maxPayloadKg });

  it("theo loại phương tiện (bán tải, xe tải, container), rồi tải trọng tăng dần, rồi mã", () => {
    const rows = [
      row("40HC", "CONTAINER", 26500),
      row("TRUCK-5T", "TRUCK", 5000),
      row("20DC", "CONTAINER", 28200),
      row("TRUCK-2T5", "TRUCK", 2500),
      row("PICKUP", "PICKUP", 800),
      row("B", "TRUCK", 5000),
    ];
    expect(sortVehicleTypeRows(rows).map((r) => r.code)).toEqual([
      "PICKUP",
      "TRUCK-2T5",
      "B",
      "TRUCK-5T",
      "40HC",
      "20DC",
    ]);
  });

  it("không đổi mảng gốc; loại lạ xuống cuối", () => {
    const rows = [row("X", "SHIP", 1), row("P", "PICKUP", 9)];
    const sorted = sortVehicleTypeRows(rows);
    expect(sorted.map((r) => r.code)).toEqual(["P", "X"]);
    expect(rows.map((r) => r.code)).toEqual(["X", "P"]);
    expect(compareVehicleTypeRows(row("P", "PICKUP", 9), row("P", "PICKUP", 9))).toBe(0);
  });
});
