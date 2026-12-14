/**
 * Hợp đồng DTO / Input của giá đặt xe (HOP-DONG-API §3.4 F1, F4; BE #569): BE bỏ null khỏi JSON; chuyến chỉ còn giá đã thoả
 * thuận chưa VAT + lúc ghi (không còn nguồn giá, VAT của hãng, ngân sách chuyến). Chỉ còn đọc ở chuyến cũ (XR-2).
 */

import { describe, expect, it } from "vitest";

import { apiLoad } from "./__fixtures__/load";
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
