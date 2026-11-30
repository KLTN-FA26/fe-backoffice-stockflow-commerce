import { describe, expect, it } from "vitest";

import {
  distanceLabel,
  estimateTakenAt,
  orderedRows,
  plannedRow,
  vehicleLabel,
} from "./estimate-selectors";

import type { CarrierEstimate, CarrierEstimateRow } from "./estimate-schemas";

const row = (patch: Partial<CarrierEstimateRow>): CarrierEstimateRow => ({
  vehicleTypeId: "vt",
  serviceCode: "HAN-TRUCK-1000",
  planned: false,
  ...patch,
});

describe("bảng giá tham khảo (kltn-docs 09 BR-30)", () => {
  it("thời điểm lấy giá 'HH:mm dd/MM' theo giờ Việt Nam", () => {
    // 02:05Z = 09:05 giờ Việt Nam
    expect(estimateTakenAt("2026-12-20T02:05:00Z")).toBe("09:05 20/12");
  });

  it("dòng xe theo kế hoạch lên đầu, các dòng so sánh giữ thứ tự", () => {
    const estimate: CarrierEstimate = {
      takenAt: "2026-12-20T02:05:00Z",
      available: true,
      rows: [
        row({ serviceCode: "A" }),
        row({ serviceCode: "B", planned: true }),
        row({ serviceCode: "C" }),
      ],
    };
    expect(orderedRows(estimate).map((r) => r.serviceCode)).toEqual(["B", "A", "C"]);
    expect(plannedRow(estimate)?.serviceCode).toBe("B");
  });

  it("tên loại xe kèm mã; thiếu thì mã dịch vụ; quãng đường không thêm đơn vị (hãng chưa ghi)", () => {
    expect(
      vehicleLabel(row({ vehicleTypeName: "Xe 1,25 tấn", vehicleTypeCode: "TRUCK-1T25" })),
    ).toBe("Xe 1,25 tấn (TRUCK-1T25)");
    expect(vehicleLabel(row({}))).toBe("HAN-TRUCK-1000");
    expect(distanceLabel(null)).toBe("—");
    expect(distanceLabel(13.47)).toBe("13,47");
  });
});
