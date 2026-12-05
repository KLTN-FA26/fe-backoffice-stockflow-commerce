import { describe, expect, it } from "vitest";

import { SHIPPING_FIELD_MESSAGES as MSG, SHIPPING_LIMITS } from "@/constants";
import { FREIGHT_FIELD_MESSAGES as FREIGHT_MSG } from "@/constants/labels-freight";

import { bookingInputSchema } from "./booking-input-schema";
import {
  cancelBookingInputSchema,
  deliveryOutcomeInputSchema,
  handoverConfirmInputSchema,
  scanPreviewInputSchema,
  shipmentRemovalInputSchema,
} from "./input-schemas";

const firstMessage = (result: { success: boolean; error?: { issues: { message: string }[] } }) =>
  result.error?.issues[0]?.message;

describe("deliveryOutcomeInputSchema", () => {
  it("giao thất bại cần lý do; 'Lý do khác' cần ghi chú (BE DeliveryOutcomeRequest)", () => {
    expect(deliveryOutcomeInputSchema.safeParse({ outcome: "DELIVERED" }).success).toBe(true);
    expect(deliveryOutcomeInputSchema.safeParse({ outcome: "RETURNED" }).success).toBe(true);
    const missingReason = deliveryOutcomeInputSchema.safeParse({ outcome: "DELIVERY_FAILED" });
    expect(firstMessage(missingReason)).toBe(MSG.reasonRequired);
    const other = deliveryOutcomeInputSchema.safeParse({
      outcome: "DELIVERY_FAILED",
      failureReason: "OTHER",
    });
    expect(firstMessage(other)).toBe(MSG.noteRequiredForOther);
    expect(
      deliveryOutcomeInputSchema.safeParse({
        outcome: "DELIVERY_FAILED",
        failureReason: "OTHER",
        note: "Khách chuyển nhà",
      }).success,
    ).toBe(true);
    expect(
      deliveryOutcomeInputSchema.safeParse({ outcome: "DELIVERY_FAILED", failureReason: "REFUSED" })
        .success,
    ).toBe(true);
    expect(deliveryOutcomeInputSchema.safeParse({ outcome: "LOST" }).success).toBe(false);
  });

  it("ghi chú / lý do chỉ giữ cho lần giao thất bại (BE không lưu ở kết quả khác)", () => {
    expect(
      deliveryOutcomeInputSchema.parse({ outcome: "DELIVERED", note: "x", failureReason: "LOST" }),
    ).toEqual({
      outcome: "DELIVERED",
      failureReason: undefined,
      note: undefined,
    });
    expect(
      deliveryOutcomeInputSchema.parse({
        outcome: "DELIVERY_FAILED",
        failureReason: "LOST",
        note: " gãy ",
      }),
    ).toMatchObject({ failureReason: "LOST", note: "gãy" });
  });
});

const GOOD = {
  vehiclePlate: "51C-628.14",
  driverName: "Lê Văn Xế",
  driverPhone: "0903123456",
  agreedPrice: "1900000",
};

describe("bookingInputSchema — đặt xe (BE BookingRequest, NC-1)", () => {
  it("giá đã thoả thuận bắt buộc (Q8): thiếu → báo bắt buộc; có → số nguyên VND", () => {
    const { agreedPrice: _omit, ...base } = GOOD;
    expect(firstMessage(bookingInputSchema.safeParse(base))).toBe(FREIGHT_MSG.agreedPriceRequired);
    expect(bookingInputSchema.parse({ ...base, agreedPrice: "1900000" }).agreedPrice).toBe(
      1_900_000,
    );
    expect(bookingInputSchema.safeParse({ ...base, agreedPrice: "9".repeat(14) }).success).toBe(
      false,
    );
  });

  it("không có hãng, mã vận đơn, giờ hẹn, thứ tự điểm giao: thân `.strict()` không nhận carrierId / waybillNo / pickupAt", () => {
    for (const extra of [
      { carrierId: "c1" },
      { waybillNo: "SFC-HAN-261204-007-7" },
      { pickupAt: "2026-11-27T08:30" },
    ])
      expect(bookingInputSchema.safeParse({ ...GOOD, ...extra }).success).toBe(false);
  });

  it.each([
    ["vehiclePlate", MSG.vehiclePlateRequired],
    ["driverName", MSG.driverNameRequiredShort],
    ["driverPhone", MSG.driverPhoneRequired],
  ])("%s bắt buộc (BE @NotBlank): trống / chỉ khoảng trắng → báo bắt buộc", (field, message) => {
    for (const blank of ["", "   "])
      expect(firstMessage(bookingInputSchema.safeParse({ ...GOOD, [field]: blank }))).toBe(message);
    expect(
      firstMessage(bookingInputSchema.safeParse({ ...GOOD, [field]: undefined })),
    ).toBeDefined();
  });

  it("cắt khoảng trắng ở ba ô bắt buộc; ghi chú tuỳ chọn: rỗng → vắng", () => {
    expect(
      bookingInputSchema.parse({
        ...GOOD,
        vehiclePlate: " 51C-1 ",
        driverName: " An ",
        driverPhone: " 0903 ",
        note: "  ",
      }),
    ).toEqual({
      vehiclePlate: "51C-1",
      driverName: "An",
      driverPhone: "0903",
      note: undefined,
      agreedPrice: 1_900_000,
    });
    expect(bookingInputSchema.parse({ ...GOOD, note: " Cổng 2 " }).note).toBe("Cổng 2");
  });

  it("giới hạn độ dài theo BE: biển số 20, tài xế 120, SĐT 32, ghi chú 500", () => {
    const tooLong = {
      vehiclePlate: "A".repeat(SHIPPING_LIMITS.vehiclePlateMax + 1),
      driverName: "A".repeat(SHIPPING_LIMITS.driverNameMax + 1),
      driverPhone: "9".repeat(SHIPPING_LIMITS.driverPhoneMax + 1),
      note: "A".repeat(SHIPPING_LIMITS.noteMax + 1),
    };
    for (const [field, value] of Object.entries(tooLong))
      expect(bookingInputSchema.safeParse({ ...GOOD, [field]: value }).success, field).toBe(false);
    expect(
      bookingInputSchema.safeParse({
        ...GOOD,
        vehiclePlate: "A".repeat(SHIPPING_LIMITS.vehiclePlateMax),
        note: "A".repeat(SHIPPING_LIMITS.noteMax),
      }).success,
    ).toBe(true);
  });
});

describe("cancelBookingInputSchema — huỷ đặt xe", () => {
  it("bắt buộc lý do (cắt khoảng trắng), tối đa 500 ký tự", () => {
    expect(firstMessage(cancelBookingInputSchema.safeParse({ reason: "   " }))).toBe(
      MSG.cancelBookingReasonRequired,
    );
    expect(cancelBookingInputSchema.parse({ reason: " Đổi xe " }).reason).toBe("Đổi xe");
    expect(
      cancelBookingInputSchema.safeParse({
        reason: "x".repeat(SHIPPING_LIMITS.cancelReasonMax + 1),
      }).success,
    ).toBe(false);
  });
});

describe("scanPreviewInputSchema (BE scan-preview: 400 khi trống hoặc quá 64 ký tự)", () => {
  it("cắt khoảng trắng, giữ nguyên chữ hoa / thường", () => {
    expect(scanPreviewInputSchema.parse({ code: "  PKG-SO-1-1-V2 " }).code).toBe("PKG-SO-1-1-V2");
  });

  it("chặn rỗng và quá dài", () => {
    expect(firstMessage(scanPreviewInputSchema.safeParse({ code: "  " }))).toBe(MSG.scanRequired);
    expect(
      firstMessage(
        scanPreviewInputSchema.safeParse({
          code: "A".repeat(SHIPPING_LIMITS.scanPreviewCodeMax + 1),
        }),
      ),
    ).toBe(MSG.scanTooLong);
  });
});

describe("handoverConfirmInputSchema (BE HandoverRequest, SPEC 04/12/2026)", () => {
  const keys = ["ISSUE_VOUCHER:o-1", "MANIFEST", "LOADING_SHEET"];

  it("phải tick đủ mọi chứng từ của lần in", () => {
    const schema = handoverConfirmInputSchema(keys);
    expect(firstMessage(schema.safeParse({ confirmedDocuments: ["MANIFEST"] }))).toBe(
      MSG.documentsNotTicked,
    );
    expect(firstMessage(schema.safeParse({ confirmedDocuments: [] }))).toBe(MSG.documentsNotTicked);
    expect(schema.safeParse({ confirmedDocuments: [...keys] }).success).toBe(true);
  });

  it("bộ chứng từ rỗng không bao giờ là 'đủ'", () => {
    expect(handoverConfirmInputSchema([]).safeParse({ confirmedDocuments: [] }).success).toBe(
      false,
    );
  });

  it("ghi chú tuỳ chọn: rỗng → vắng, cắt khoảng trắng, tối đa 500 ký tự", () => {
    const schema = handoverConfirmInputSchema(keys);
    expect(schema.parse({ confirmedDocuments: [...keys], note: "  " }).note).toBeUndefined();
    expect(schema.parse({ confirmedDocuments: [...keys], note: " Giao 8h " }).note).toBe("Giao 8h");
    expect(
      schema.safeParse({
        confirmedDocuments: [...keys],
        note: "x".repeat(SHIPPING_LIMITS.noteMax + 1),
      }).success,
    ).toBe(false);
  });
});

describe("shipmentRemovalInputSchema (BE ShipmentRemovalRequest, BR-40)", () => {
  it("1–50 lô; ghi chú tuỳ chọn", () => {
    expect(firstMessage(shipmentRemovalInputSchema.safeParse({ shipmentIds: [] }))).toBe(
      MSG.removalNoShipment,
    );
    expect(
      shipmentRemovalInputSchema.safeParse({
        shipmentIds: Array.from(
          { length: SHIPPING_LIMITS.removalMaxShipments + 1 },
          (_, i) => `s${i}`,
        ),
      }).success,
    ).toBe(false);
    expect(
      shipmentRemovalInputSchema.parse({ shipmentIds: ["s1"], note: "  " }).note,
    ).toBeUndefined();
  });
});
