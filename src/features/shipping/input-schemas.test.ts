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
  waybillInputSchema,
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

describe("bookingInputSchema — đặt xe (BE BookingRequest)", () => {
  it("giá đã thoả thuận bắt buộc cho mọi hãng (Q8): thiếu → báo bắt buộc; có → số nguyên VND", () => {
    const base = { carrierId: "c1" };
    expect(firstMessage(bookingInputSchema.safeParse(base))).toBe(FREIGHT_MSG.agreedPriceRequired);
    expect(bookingInputSchema.parse({ ...base, agreedPrice: "1900000" }).agreedPrice).toBe(
      1_900_000,
    );
    expect(bookingInputSchema.safeParse({ ...base, agreedPrice: "9".repeat(14) }).success).toBe(
      false,
    );
  });

  it("BE #569 bỏ giờ hẹn lấy hàng và thứ tự điểm giao: thân đặt xe `.strict()` không nhận pickupAt", () => {
    expect(
      bookingInputSchema.safeParse({
        carrierId: "c1",
        agreedPrice: "1",
        pickupAt: "2026-11-27T08:30",
      }).success,
    ).toBe(false);
  });

  it("chỉ hãng là bắt buộc; biển số, tài xế, SĐT tuỳ chọn, cắt khoảng trắng, rỗng → vắng", () => {
    expect(firstMessage(bookingInputSchema.safeParse({ carrierId: "", agreedPrice: "1" }))).toBe(
      MSG.carrierRequired,
    );
    expect(
      bookingInputSchema.parse({
        carrierId: "c1",
        vehiclePlate: "  ",
        driverName: " ",
        agreedPrice: "1900000",
      }),
    ).toEqual({
      carrierId: "c1",
      vehiclePlate: undefined,
      driverName: undefined,
      driverPhone: undefined,
      waybillNo: undefined,
      agreedPrice: 1_900_000,
    });
    expect(
      bookingInputSchema.parse({ carrierId: "c1", vehiclePlate: " 51C-1 ", agreedPrice: "1" })
        .vehiclePlate,
    ).toBe("51C-1");
  });

  it("giới hạn độ dài theo BE: biển số 20, tài xế 120, SĐT 32", () => {
    const base = { carrierId: "c1", agreedPrice: "1000" };
    expect(
      bookingInputSchema.safeParse({
        ...base,
        vehiclePlate: "A".repeat(SHIPPING_LIMITS.vehiclePlateMax + 1),
      }).success,
    ).toBe(false);
    expect(
      bookingInputSchema.safeParse({
        ...base,
        driverName: "A".repeat(SHIPPING_LIMITS.driverNameMax + 1),
      }).success,
    ).toBe(false);
    expect(
      bookingInputSchema.safeParse({
        ...base,
        driverPhone: "9".repeat(SHIPPING_LIMITS.driverPhoneMax + 1),
      }).success,
    ).toBe(false);
  });
});

describe("cancelBookingInputSchema — huỷ đặt xe", () => {
  it("bắt buộc lý do (cắt khoảng trắng), tối đa 500 ký tự", () => {
    expect(firstMessage(cancelBookingInputSchema.safeParse({ reason: "   " }))).toBe(
      MSG.cancelBookingReasonRequired,
    );
    expect(cancelBookingInputSchema.parse({ reason: " Hãng huỷ " }).reason).toBe("Hãng huỷ");
    expect(
      cancelBookingInputSchema.safeParse({
        reason: "x".repeat(SHIPPING_LIMITS.cancelReasonMax + 1),
      }).success,
    ).toBe(false);
  });
});

describe("bookingInputSchema — mã vận đơn (BE BookingRequest)", () => {
  const base = { carrierId: "c1", agreedPrice: "1000" };

  it("mã vận đơn tuỳ chọn: rỗng → vắng, có thì cắt khoảng trắng", () => {
    expect(bookingInputSchema.parse({ ...base, waybillNo: "  " }).waybillNo).toBeUndefined();
    expect(bookingInputSchema.parse({ ...base, waybillNo: " GHN-1 " }).waybillNo).toBe("GHN-1");
  });

  it("mã vận đơn có dấu / khoảng trắng giữa chừng hoặc quá 64 ký tự bị từ chối", () => {
    expect(firstMessage(bookingInputSchema.safeParse({ ...base, waybillNo: "GHN 1" }))).toBe(
      MSG.waybillInvalid,
    );
    expect(firstMessage(bookingInputSchema.safeParse({ ...base, waybillNo: "VẬN-1" }))).toBe(
      MSG.waybillInvalid,
    );
    expect(
      firstMessage(
        bookingInputSchema.safeParse({
          ...base,
          waybillNo: "A".repeat(SHIPPING_LIMITS.waybillNoMax + 1),
        }),
      ),
    ).toBe(MSG.waybillInvalid);
    expect(
      bookingInputSchema.safeParse({
        ...base,
        waybillNo: "A".repeat(SHIPPING_LIMITS.waybillNoMax),
      }).success,
    ).toBe(true);
  });
});

describe("waybillInputSchema — nhập / sửa mã vận đơn (BE WaybillRequest)", () => {
  it("mã vận đơn bắt buộc, 1-64 ký tự in được không khoảng trắng", () => {
    const schema = waybillInputSchema(false);
    expect(firstMessage(schema.safeParse({ waybillNo: "  " }))).toBe(MSG.waybillRequired);
    expect(firstMessage(schema.safeParse({ waybillNo: "GHN 1" }))).toBe(MSG.waybillInvalid);
    expect(
      firstMessage(schema.safeParse({ waybillNo: "A".repeat(SHIPPING_LIMITS.waybillNoMax + 1) })),
    ).toBe(MSG.waybillInvalid);
    expect(schema.parse({ waybillNo: " GHN-250001 " }).waybillNo).toBe("GHN-250001");
  });

  it("trước khi rời kho: lý do tuỳ chọn, biển số / tài xế / SĐT rỗng → vắng", () => {
    const parsed = waybillInputSchema(false).parse({
      waybillNo: "GHN-1",
      vehiclePlate: " ",
      driverName: " An ",
      reason: "",
    });
    expect(parsed).toEqual({
      waybillNo: "GHN-1",
      vehiclePlate: undefined,
      driverName: "An",
      driverPhone: undefined,
      reason: undefined,
    });
  });

  it("sau khi rời kho (sửa mã, BR-24): lý do bắt buộc", () => {
    const schema = waybillInputSchema(true);
    expect(schema.safeParse({ waybillNo: "GHN-2" }).success).toBe(false);
    expect(firstMessage(schema.safeParse({ waybillNo: "GHN-2", reason: "" }))).toBe(
      MSG.waybillReasonRequired,
    );
    expect(firstMessage(schema.safeParse({ waybillNo: "GHN-2", reason: "   " }))).toBe(
      MSG.waybillReasonRequired,
    );
    expect(schema.parse({ waybillNo: "GHN-2", reason: " Nhập nhầm " }).reason).toBe("Nhập nhầm");
    expect(
      schema.safeParse({
        waybillNo: "GHN-2",
        reason: "x".repeat(SHIPPING_LIMITS.cancelReasonMax + 1),
      }).success,
    ).toBe(false);
  });

  it("giới hạn độ dài biển số 20, tài xế 120, SĐT 32", () => {
    const schema = waybillInputSchema(false);
    const base = { waybillNo: "GHN-1" };
    expect(
      schema.safeParse({ ...base, vehiclePlate: "5".repeat(SHIPPING_LIMITS.vehiclePlateMax + 1) })
        .success,
    ).toBe(false);
    expect(
      schema.safeParse({ ...base, driverName: "A".repeat(SHIPPING_LIMITS.driverNameMax + 1) })
        .success,
    ).toBe(false);
    expect(
      schema.safeParse({ ...base, driverPhone: "9".repeat(SHIPPING_LIMITS.driverPhoneMax + 1) })
        .success,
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
