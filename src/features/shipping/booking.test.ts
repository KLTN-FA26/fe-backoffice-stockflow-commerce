import { describe, expect, it } from "vitest";

import { bookingRequestBody } from "./booking";
import { localInstant } from "./local-time";
import { milestoneTimeProblem } from "./milestone-time";

import type { BookingValues } from "./types";

const values = (patch: Partial<BookingValues> = {}): BookingValues => ({
  vehiclePlate: "51C-628.14",
  driverName: "Lê Văn Xế",
  driverPhone: "0903123456",
  note: undefined,
  agreedPrice: 1_900_000,
  ...patch,
});

describe("localInstant — giờ Việt Nam (UTC+7) → Instant UTC", () => {
  it("trừ 7 giờ", () => {
    expect(localInstant("2026-11-20T08:30")).toBe("2026-11-20T01:30:00.000Z");
  });

  it("qua nửa đêm lùi sang ngày trước", () => {
    expect(localInstant("2026-11-20T03:00")).toBe("2026-11-19T20:00:00.000Z");
  });

  it("rỗng, vắng hoặc sai dạng → undefined", () => {
    expect(localInstant(undefined)).toBeUndefined();
    expect(localInstant("")).toBeUndefined();
    expect(localInstant("20/11/2026 08:30")).toBeUndefined();
    expect(localInstant("2026-11-20")).toBeUndefined();
    expect(localInstant("2026-11-20T08:30:00")).toBeUndefined();
    expect(localInstant("2026-13-40T99:99")).toBeUndefined();
  });
});

describe("bookingRequestBody (NC-1: đặt xe khai báo tay, không hãng)", () => {
  it("biển số / tài xế / SĐT + giá đã thoả thuận chưa VAT (VC-11); không hãng, không mã vận đơn, không giờ hẹn, không điểm giao", () => {
    const body = bookingRequestBody(values());
    expect(body).toEqual({
      vehiclePlate: "51C-628.14",
      driverName: "Lê Văn Xế",
      driverPhone: "0903123456",
      agreedPrice: 1_900_000,
    });
    for (const gone of ["carrierId", "waybillNo", "pickupAt", "stopShipmentIds", "note"])
      expect(body).not.toHaveProperty(gone);
  });

  it("ghi chú có thì gửi", () => {
    expect(bookingRequestBody(values({ note: "Giao trước 9h" }))).toMatchObject({
      note: "Giao trước 9h",
    });
  });
});

describe("milestoneTimeProblem — thời điểm bên vận chuyển báo mốc hành trình (BR-36)", () => {
  const now = new Date("2026-12-02T10:00:00Z");
  const dispatchedAt = "2026-12-02T02:00:30Z";

  it("hợp lệ: sau lúc xe rời kho, không ở tương lai", () => {
    expect(milestoneTimeProblem("2026-12-02T12:00", { dispatchedAt, now })).toBeNull();
  });

  it("đúng phút xe rời kho vẫn được (so theo phút, như BE)", () => {
    // 02:00:30Z = 09:00 giờ Việt Nam
    expect(milestoneTimeProblem("2026-12-02T09:00", { dispatchedAt, now })).toBeNull();
    expect(milestoneTimeProblem("2026-12-02T08:59", { dispatchedAt, now })).not.toBeNull();
  });

  it("ở tương lai bị từ chối", () => {
    expect(milestoneTimeProblem("2026-12-02T18:00", { dispatchedAt, now })).not.toBeNull();
  });

  it("rỗng / sai dạng = chưa nhập đủ", () => {
    expect(milestoneTimeProblem("", { dispatchedAt, now })).not.toBeNull();
    expect(milestoneTimeProblem("2026-12-02", { dispatchedAt, now })).not.toBeNull();
  });
});
