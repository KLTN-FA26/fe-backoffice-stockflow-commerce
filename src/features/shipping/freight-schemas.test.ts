/**
 * Hợp đồng DTO / Input của giá đặt xe (HOP-DONG-API §3.4 F1, F4; BE #569): BE bỏ null khỏi JSON; chuyến chỉ còn giá đã thoả
 * thuận chưa VAT + lúc ghi (không còn nguồn giá, VAT của hãng, ngân sách chuyến); thân gửi đi `.strict()` khớp `BookingRequest`.
 */

import { describe, expect, it } from "vitest";

import { apiLoad } from "./__fixtures__/load";
import { bookingInputSchema } from "./booking-input-schema";
import { agreedPriceSchema } from "./freight-schemas";
import { beLoadSchema } from "./load-schemas";

describe("giá đặt xe trên chuyến (F4)", () => {
  it("chuyến: giá đặt chưa VAT và lúc ghi; chuyến chưa đặt / đặt trước khi ghi giá thì vắng", () => {
    const booked = beLoadSchema.parse({
      ...apiLoad(),
      bookedPrice: 1_900_000,
      bookedPriceAt: "2026-12-01T04:00:00Z",
    });
    expect(booked.bookedPrice).toBe(1_900_000);
    expect(booked.bookedPriceAt).toBe("2026-12-01T04:00:00Z");
    expect(beLoadSchema.parse(apiLoad()).bookedPrice).toBeUndefined();
  });

  it("BE #569 bỏ nguồn giá, VAT của hãng, ngân sách chuyến, ngưỡng, yêu cầu duyệt, kiểm ngân sách: không còn trong DTO", () => {
    const parsed = beLoadSchema.parse({
      ...apiLoad(),
      bookedPrice: 1_900_000,
      bookedPriceSource: "DISPATCHER",
      bookedPriceVat: 100_000,
      freightBudget: 1_760_000,
      freightBudgetStatus: "FULL",
      overrunThresholdPercent: 10,
      overrunReviewId: "r-1",
      freightCheck: "CHECKED",
    });
    for (const key of [
      "bookedPriceSource",
      "bookedPriceVat",
      "freightBudget",
      "freightBudgetStatus",
      "overrunThresholdPercent",
      "overrunReviewId",
      "freightCheck",
    ])
      expect(parsed).not.toHaveProperty(key);
  });
});

describe("Input `.strict()`", () => {
  it("giá đã thoả thuận: VND nguyên ≥ 0, tối đa 13 chữ số (BE @Digits(integer = 13))", () => {
    expect(agreedPriceSchema.safeParse(0).success).toBe(true);
    expect(agreedPriceSchema.safeParse(9_999_999_999_999).success).toBe(true);
    expect(agreedPriceSchema.safeParse(10_000_000_000_000).success).toBe(false);
    expect(agreedPriceSchema.safeParse(1.5).success).toBe(false);
    expect(agreedPriceSchema.safeParse(-1).success).toBe(false);
  });

  it("đặt xe (F1, Q8): giá bắt buộc; không nhận trường lạ (kể cả carrierId / waybillNo cũ)", () => {
    const form = {
      vehiclePlate: "51C-1",
      driverName: "An",
      driverPhone: "0903",
      agreedPrice: "",
    };
    expect(bookingInputSchema.safeParse(form).success).toBe(false);
    expect(bookingInputSchema.parse({ ...form, agreedPrice: "1900000" }).agreedPrice).toBe(
      1_900_000,
    );
    for (const extra of [{ extra: 1 }, { carrierId: "car-1" }, { waybillNo: "W-1" }])
      expect(bookingInputSchema.safeParse({ ...form, agreedPrice: "1", ...extra }).success).toBe(
        false,
      );
  });
});
