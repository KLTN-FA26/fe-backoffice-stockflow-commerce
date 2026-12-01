/**
 * Hợp đồng DTO / Input của ngân sách chuyến (HOP-DONG-API §3.4 F1–F5): BE bỏ null khỏi JSON, mã lạ → UNKNOWN; thân gửi đi
 * `.strict()` khớp đúng `BookingRequest` / yêu cầu F5.
 */

import { describe, expect, it } from "vitest";

import { apiLoad } from "./__fixtures__/load";
import { beCarrierEstimateSchema } from "./estimate-schemas";
import { bookingInputSchema } from "./booking-input-schema";
import {
  agreedPriceSchema,
  freightBudgetSchema,
  freightOverrunRequestInputSchema,
} from "./freight-schemas";
import { beLoadSchema } from "./load-schemas";

const REVIEW = {
  id: "for-1",
  status: "APPROVED",
  loadId: "load-1",
  loadCode: "LD-1",
  warehouseId: "wh-1",
  carrierId: "car-1",
  priceExclVat: 2_300_000,
  priceSource: "DISPATCHER",
  freightBudget: 1_760_000,
  budgetStatus: "FULL",
  thresholdPercent: 10,
  overrunPercent: 30.68,
  approvalLimit: 1_936_000,
  orders: [{ orderId: "o-1", orderNumber: "SO-1" }],
  requestNote: "Hết xe giá thấp",
  requestedAt: "2026-12-01T02:00:00Z",
  requestedBy: "u-1",
  decidedAt: "2026-12-01T03:00:00Z",
  decidedBy: "u-2",
  usable: true,
  version: 1,
};

describe("freightBudgetSchema (F3)", () => {
  it("BE bỏ null: ngân sách / giới hạn vắng → null, danh sách vắng → []; review trong đó đọc được", () => {
    const parsed = freightBudgetSchema.parse({
      loadId: "load-1",
      loadCode: "LD-1",
      budgetStatus: "NONE",
      thresholdPercent: 10,
      cartons: 4,
      cartonsWithoutBudget: 4,
      lastRejected: { ...REVIEW, status: "REJECTED", decisionNote: "Cao quá" },
    });
    expect(parsed.freightBudget).toBeNull();
    expect(parsed.approvalLimit).toBeNull();
    expect(parsed.approvedReviews).toEqual([]);
    expect(parsed.orders).toEqual([]);
    expect(parsed.lastRejected?.decisionNote).toBe("Cao quá");
    expect(parsed.lastRejected?.orders[0]?.customerName).toBeNull();
  });

  it("mã lạ (BE thêm về sau) → UNKNOWN, không vỡ màn", () => {
    const parsed = freightBudgetSchema.parse({
      loadId: "load-1",
      loadCode: "LD-1",
      budgetStatus: "SOMETHING_NEW",
      thresholdPercent: 10,
      cartons: 0,
      cartonsWithoutBudget: 0,
      approvedReviews: [{ ...REVIEW, status: "ESCALATED", priceSource: "AI" }],
    });
    expect(parsed.budgetStatus).toBe("UNKNOWN");
    expect(parsed.approvedReviews[0]?.status).toBe("UNKNOWN");
    expect(parsed.approvedReviews[0]?.priceSource).toBe("UNKNOWN");
  });
});

describe("F2 / F4 — trường thêm (additive)", () => {
  it("bảng giá: dòng có giá chưa VAT + cờ cần duyệt, cả bảng có `freight`; BE cũ không có → vẫn đọc", () => {
    const base = { takenAt: "2026-12-01T02:00:00Z", available: true, rows: [] };
    expect(beCarrierEstimateSchema.parse(base).freight).toBeUndefined();
    const parsed = beCarrierEstimateSchema.parse({
      ...base,
      rows: [
        {
          vehicleTypeId: "vt-1",
          serviceCode: "SGN-TRUCK",
          planned: true,
          totalPrice: 1_620_000,
          priceExclVat: 1_500_000,
          needsApproval: false,
        },
      ],
      freight: {
        loadId: "l",
        loadCode: "L",
        budgetStatus: "FULL",
        freightBudget: 1_650_000,
        thresholdPercent: 10,
        cartons: 1,
        cartonsWithoutBudget: 0,
      },
    });
    expect(parsed.rows[0]?.priceExclVat).toBe(1_500_000);
    expect(parsed.freight?.freightBudget).toBe(1_650_000);
  });

  it("chuyến: giá đặt, VAT, nguồn giá, ngân sách — chuyến đặt trước khi áp dụng thì vắng hết", () => {
    const booked = beLoadSchema.parse({
      ...apiLoad(),
      bookedPrice: 1_900_000,
      bookedPriceSource: "DISPATCHER",
      bookedPriceAt: "2026-12-01T04:00:00Z",
      freightBudget: 1_760_000,
      freightBudgetStatus: "FULL",
      overrunThresholdPercent: 10,
    });
    expect(booked.bookedPrice).toBe(1_900_000);
    expect(booked.bookedPriceSource).toBe("DISPATCHER");
    expect(beLoadSchema.parse(apiLoad()).bookedPrice).toBeUndefined();
  });
});

describe("Input `.strict()`", () => {
  it("F5: lời xin bắt buộc 1..500, không nhận trường lạ; `requestId` là UUID", () => {
    const body = {
      requestId: "0193c3f0-7b1e-7cc2-9d55-6c1f2a1b0c01",
      carrierId: "car-1",
      agreedPrice: 2_300_000,
      note: "  Hết xe giá thấp  ",
    };
    expect(freightOverrunRequestInputSchema.parse(body).note).toBe("Hết xe giá thấp");
    expect(freightOverrunRequestInputSchema.safeParse({ ...body, note: "   " }).success).toBe(
      false,
    );
    expect(
      freightOverrunRequestInputSchema.safeParse({ ...body, note: "x".repeat(501) }).success,
    ).toBe(false);
    expect(freightOverrunRequestInputSchema.safeParse({ ...body, price: 1 }).success).toBe(false);
    expect(freightOverrunRequestInputSchema.safeParse({ ...body, requestId: "abc" }).success).toBe(
      false,
    );
  });

  it("giá đã thoả thuận: VND nguyên ≥ 0, tối đa 13 chữ số (BE @Digits(integer = 13))", () => {
    expect(agreedPriceSchema.safeParse(0).success).toBe(true);
    expect(agreedPriceSchema.safeParse(9_999_999_999_999).success).toBe(true);
    expect(agreedPriceSchema.safeParse(10_000_000_000_000).success).toBe(false);
    expect(agreedPriceSchema.safeParse(1.5).success).toBe(false);
    expect(agreedPriceSchema.safeParse(-1).success).toBe(false);
  });

  it("đặt xe (F1, BREAKING): hãng không có API phải có giá; hãng API thì không cần", () => {
    const form = {
      carrierId: "car-1",
      vehiclePlate: "",
      driverName: "",
      driverPhone: "",
      waybillNo: "",
      pickupAt: "",
      agreedPrice: "",
    };
    expect(bookingInputSchema.safeParse({ ...form, apiBooking: false }).success).toBe(false);
    expect(bookingInputSchema.parse({ ...form, apiBooking: true }).agreedPrice).toBeUndefined();
    expect(
      bookingInputSchema.parse({ ...form, agreedPrice: "1900000", apiBooking: false }).agreedPrice,
    ).toBe(1_900_000);
    expect(bookingInputSchema.safeParse({ ...form, apiBooking: false, extra: 1 }).success).toBe(
      false,
    );
  });
});
