/** Lỗi trùng chuyến của màn Tài xế (docs 09 BR-49, hợp đồng P2 `DRIVER_ON_TRIP`): câu tiếng Việt nêu mã chuyến đang giữ. */
import { describe, expect, it } from "vitest";

import { DRIVER_ERROR_MESSAGES, DRIVER_ON_TRIP_MESSAGE } from "@/constants";
import { ApiError } from "@/lib/api/error";

import { driverErrorMessage } from "./errors";

const onTrip = (details?: Record<string, unknown>) =>
  new ApiError(
    409,
    "DRIVER_ON_TRIP",
    "Held by trip",
    undefined,
    undefined,
    undefined,
    undefined,
    details,
  );

describe("driverErrorMessage — DRIVER_ON_TRIP", () => {
  it("BE gửi mã chuyến (`details.loadCode`) → câu nêu chuyến đang giữ", () => {
    expect(driverErrorMessage(onTrip({ loadCode: "SFC-HAN-261211-002-5" }))).toBe(
      DRIVER_ON_TRIP_MESSAGE("SFC-HAN-261211-002-5"),
    );
    expect(driverErrorMessage(onTrip({ loadCode: "SFC-HAN-261211-002-5" }))).toMatch(
      /SFC-HAN-261211-002-5/,
    );
  });

  it("không có mã chuyến → câu chung tiếng Việt, không lộ câu tiếng Anh của BE", () => {
    expect(driverErrorMessage(onTrip())).toBe(DRIVER_ERROR_MESSAGES.DRIVER_ON_TRIP);
    expect(driverErrorMessage(onTrip({ loadCode: "  " }))).toBe(
      DRIVER_ERROR_MESSAGES.DRIVER_ON_TRIP,
    );
  });
});
