/** Lỗi trùng chuyến của màn Xe (docs 09 BR-49, hợp đồng P2 `VEHICLE_ON_TRIP`): câu tiếng Việt nêu mã chuyến đang giữ. */
import { describe, expect, it } from "vitest";

import { VEHICLE_ERROR_MESSAGES, VEHICLE_ON_TRIP_MESSAGE } from "@/constants";
import { ApiError } from "@/lib/api/error";

import { vehicleErrorMessage } from "./errors";

const onTrip = (details?: Record<string, unknown>) =>
  new ApiError(
    409,
    "VEHICLE_ON_TRIP",
    "Held by trip",
    undefined,
    undefined,
    undefined,
    undefined,
    details,
  );

describe("vehicleErrorMessage — VEHICLE_ON_TRIP", () => {
  it("BE gửi mã chuyến (`details.loadCode`) → câu nêu chuyến đang giữ", () => {
    expect(vehicleErrorMessage(onTrip({ loadCode: "SFC-HAN-261211-002-5" }))).toBe(
      VEHICLE_ON_TRIP_MESSAGE("SFC-HAN-261211-002-5"),
    );
    expect(vehicleErrorMessage(onTrip({ loadCode: "SFC-HAN-261211-002-5" }))).toMatch(
      /SFC-HAN-261211-002-5/,
    );
  });

  it("không có mã chuyến → câu chung tiếng Việt, không lộ câu tiếng Anh của BE", () => {
    expect(vehicleErrorMessage(onTrip())).toBe(VEHICLE_ERROR_MESSAGES.VEHICLE_ON_TRIP);
    expect(vehicleErrorMessage(onTrip({ loadCode: "  " }))).toBe(
      VEHICLE_ERROR_MESSAGES.VEHICLE_ON_TRIP,
    );
  });
});
