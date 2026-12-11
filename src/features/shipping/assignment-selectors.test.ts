/**
 * Selector phân xe & tài xế (docs 09 BR-42, BR-49): ứng viên bận ở chuyến khác hiện mờ "Đang ở chuyến …" và không chọn được;
 * bận ở chính chuyến này (xe / tài xế đang phân) vẫn chọn được khi đổi một bên; chuyến cũ có thông tin đặt xe cũ.
 */
import { describe, expect, it } from "vitest";

import { UI_LABELS } from "@/constants";

import { assignedLoad, legacyPlannedLoad, plannedLoad } from "./__fixtures__/ftl-load";
import {
  driverOptionsOf,
  hasLegacyBooking,
  isAssigned,
  isBusyElsewhere,
  isSameAssignment,
  pickable,
  vehicleOptionsOf,
} from "./assignment-selectors";

import type { DriverCandidate, VehicleCandidate } from "./types";

const D = UI_LABELS.shipping.assignment.dialog;
const LOAD = "LD-F001";
const vehicles: VehicleCandidate[] = [
  {
    vehicleId: "v-busy",
    plate: "51C-111.11",
    busyLoadId: "ld-9",
    busyLoadCode: "SFC-HAN-261211-009-3",
  },
  { vehicleId: "v-free", plate: "51C-222.22" },
  { vehicleId: "v-mine", plate: "51C-333.33", busyLoadId: LOAD, busyLoadCode: LOAD },
];
const drivers: DriverCandidate[] = [
  { userId: "d-busy", name: "Tài xế bận", phone: "0901", busyLoadId: "ld-9" },
  { userId: "d-free", name: "Tài xế rảnh", phone: "0902", licenseClass: "C" },
];

describe("isBusyElsewhere — BR-49", () => {
  it("bận ở chuyến khác → khoá; rảnh hoặc bận ở chính chuyến này → chọn được", () => {
    expect(isBusyElsewhere(vehicles[0] ?? { vehicleId: "", plate: "" }, LOAD)).toBe(true);
    expect(isBusyElsewhere({ busyLoadCode: "SFC-1" }, LOAD)).toBe(true);
    expect(isBusyElsewhere({}, LOAD)).toBe(false);
    expect(isBusyElsewhere({ busyLoadId: LOAD, busyLoadCode: LOAD }, LOAD)).toBe(false);
  });
});

describe("vehicleOptionsOf / driverOptionsOf — dòng của combobox", () => {
  it("xe rảnh trước, xe bận sau: mờ (disabled) kèm 'Đang ở chuyến <mã>'", () => {
    expect(vehicleOptionsOf(vehicles, LOAD)).toEqual([
      { value: "v-free", label: "51C-222.22" },
      { value: "v-mine", label: "51C-333.33" },
      {
        value: "v-busy",
        label: "51C-111.11",
        tag: D.busy("SFC-HAN-261211-009-3"),
        disabled: true,
      },
    ]);
  });

  it("tài xế: tên + 'điện thoại · bằng', tìm được theo số điện thoại; bận không có mã chuyến → câu chung", () => {
    expect(driverOptionsOf(drivers, LOAD)).toEqual([
      {
        value: "d-free",
        label: "Tài xế rảnh",
        detail: `0902 · ${D.licenseClass("C")}`,
        keywords: ["0902"],
      },
      {
        value: "d-busy",
        label: "Tài xế bận",
        detail: "0901",
        keywords: ["0901"],
        tag: D.busyNoCode,
        disabled: true,
      },
    ]);
  });

  it("danh sách rỗng → không dòng nào", () => {
    expect(vehicleOptionsOf([], LOAD)).toEqual([]);
    expect(driverOptionsOf([], LOAD)).toEqual([]);
  });
});

describe("pickable — chỉ nhận ứng viên có trong danh sách và không bận ở chuyến khác", () => {
  it("rảnh / của chính chuyến → có; bận / không có → undefined", () => {
    const idOf = (v: VehicleCandidate) => v.vehicleId;
    expect(pickable(vehicles, "v-free", idOf, LOAD)?.plate).toBe("51C-222.22");
    expect(pickable(vehicles, "v-mine", idOf, LOAD)?.plate).toBe("51C-333.33");
    expect(pickable(vehicles, "v-busy", idOf, LOAD)).toBeUndefined();
    expect(pickable(vehicles, "v-none", idOf, LOAD)).toBeUndefined();
  });
});

describe("isAssigned / isSameAssignment / hasLegacyBooking", () => {
  it("đã phân khi có cả xe và tài xế", () => {
    expect(isAssigned(assignedLoad())).toBe(true);
    expect(isAssigned(plannedLoad())).toBe(false);
    expect(isAssigned(assignedLoad({ assignedDriver: undefined }))).toBe(false);
  });

  it("đổi xe / tài xế mà giữ nguyên cả hai = không đổi gì", () => {
    const load = assignedLoad();
    expect(isSameAssignment(load, { vehicleId: "veh-1", driverUserId: "drv-1" })).toBe(true);
    expect(isSameAssignment(load, { vehicleId: "veh-2", driverUserId: "drv-1" })).toBe(false);
    expect(isSameAssignment(load, { vehicleId: "veh-1", driverUserId: "drv-2" })).toBe(false);
  });

  it("chuyến cũ còn mã vận đơn / giá / lúc đặt / ghi chú đặt xe → có khối 'Thông tin đặt xe (cũ)'", () => {
    expect(hasLegacyBooking(legacyPlannedLoad())).toBe(true);
    expect(hasLegacyBooking(assignedLoad())).toBe(false);
    expect(hasLegacyBooking({ bookedPrice: 0 })).toBe(true);
    expect(hasLegacyBooking({ waybillNo: "" })).toBe(false);
  });
});
