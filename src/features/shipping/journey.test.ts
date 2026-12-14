/**
 * Mốc hành trình (hợp đồng P4 §Luật mốc, docs 09 §4.5, BR-51, BR-55, GT-16): mốc Quản lý kho nhập thay được lúc này, thân gửi đi,
 * câu lỗi tiếng Việt. Hàm thuần — không render.
 */

import { describe, expect, it } from "vitest";

import { SHIPPING_ERROR_MESSAGES } from "@/constants";
import { ApiError } from "@/lib/api/error";

import { dispatchedLoad } from "./__fixtures__/ftl-load";
import { loadShipment } from "./__fixtures__/load";
import { carrierReportedAt, isLegacyMilestone, journeyChoices } from "./journey";
import { journeyErrorMessage, pendingShipmentCodesOf } from "./journey-errors";
import { journeyOnBehalfInputSchema } from "./journey-input-schema";

import type { Load, LoadShipment, TrackingMilestone } from "./types";

const AT = "2026-12-11T02:00:00Z";
const DEPARTED: TrackingMilestone = { milestone: "DEPARTED", recordedAt: AT };
const arrivedAt = (shipment: LoadShipment): TrackingMilestone => ({
  milestone: "ARRIVED",
  shipmentId: shipment.shipmentId,
  shipmentCode: shipment.code,
  recordedAt: AT,
});
const S1 = loadShipment("SO-1-S1", [], { status: "HANDED_OVER" });
const S2 = loadShipment("SO-2-S1", [], { status: "HANDED_OVER" });
const trip = (patch: Partial<Load>) => dispatchedLoad({ shipments: [S1, S2], ...patch });
const keys = (load: Load) => journeyChoices(load).map((choice) => choice.key);

describe("journeyChoices — mốc nhập thay được lúc này (hợp đồng P4)", () => {
  it("chưa rời kho: chỉ Rời kho (Đã tới nơi / Về kho phải sau Rời kho)", () => {
    expect(keys(trip({}))).toEqual(["DEPARTED"]);
  });

  it("chuyến cũ chỉ có mốc cũ (đã lấy hàng / đang giao): vẫn phải nhập Rời kho trước (q3 P4)", () => {
    const legacy = { milestone: "IN_TRANSIT" as const, reportedAt: AT };
    expect(keys(trip({ trackingMilestones: [legacy] }))).toEqual(["DEPARTED"]);
  });

  it("đã rời kho: Đã tới nơi cho từng lô còn HANDED_OVER, kèm mã lô; chưa Về kho khi còn lô chờ kết quả (BR-55)", () => {
    const choices = journeyChoices(trip({ trackingMilestones: [DEPARTED] }));
    expect(choices).toEqual([
      {
        key: `ARRIVED:${S1.shipmentId}`,
        milestone: "ARRIVED",
        shipmentId: S1.shipmentId,
        shipmentCode: "SO-1-S1",
      },
      {
        key: `ARRIVED:${S2.shipmentId}`,
        milestone: "ARRIVED",
        shipmentId: S2.shipmentId,
        shipmentCode: "SO-2-S1",
      },
    ]);
  });

  it("Đã tới nơi một lần mỗi lô; lô đã có kết quả không còn Đã tới nơi", () => {
    const settled = { ...S2, status: "DELIVERY_FAILED" as const };
    expect(
      keys(trip({ shipments: [S1, settled], trackingMilestones: [DEPARTED, arrivedAt(S1)] })),
    ).toEqual([]);
  });

  it("không còn lô HANDED_OVER (đã giao / giao thất bại / hàng hoàn): chỉ Về kho", () => {
    const shipments = [
      { ...S1, status: "DELIVERED" as const },
      { ...S2, status: "DELIVERY_FAILED" as const },
    ];
    expect(keys(trip({ shipments, trackingMilestones: [DEPARTED, arrivedAt(S1)] }))).toEqual([
      "RETURNED",
    ]);
  });

  it("chuyến chưa bàn giao / đã về kho / đã huỷ: không nhập thay được gì", () => {
    for (const status of ["ASSIGNED", "COMPLETED", "CANCELLED"] as const) {
      expect(keys(trip({ status, trackingMilestones: [DEPARTED] }))).toEqual([]);
    }
  });

  it("mốc cũ chỉ đọc: nhận ra mốc cũ, giờ bên vận chuyển báo đọc từ carrierReportedAt (P4) hoặc reportedAt (BE #569)", () => {
    expect(isLegacyMilestone({ milestone: "PICKED_UP" })).toBe(true);
    expect(isLegacyMilestone({ milestone: "DEPARTED" })).toBe(false);
    expect(carrierReportedAt({ carrierReportedAt: AT })).toBe(AT);
    expect(carrierReportedAt({ reportedAt: AT })).toBe(AT);
    expect(carrierReportedAt({})).toBeNull();
  });
});

describe("journeyOnBehalfInputSchema — thân nhập thay (GT-16)", () => {
  it("lý do bắt buộc, cắt khoảng trắng, ≤ 500", () => {
    expect(
      journeyOnBehalfInputSchema.safeParse({ milestone: "DEPARTED", note: "  " }).success,
    ).toBe(false);
    expect(
      journeyOnBehalfInputSchema.safeParse({ milestone: "DEPARTED", note: "x".repeat(501) })
        .success,
    ).toBe(false);
    expect(journeyOnBehalfInputSchema.parse({ milestone: "DEPARTED", note: " mất sóng " })).toEqual(
      {
        milestone: "DEPARTED",
        note: "mất sóng",
      },
    );
  });

  it("ARRIVED bắt buộc lô giao; mốc khác không gửi shipmentId; mốc cũ không nhận", () => {
    expect(journeyOnBehalfInputSchema.safeParse({ milestone: "ARRIVED", note: "a" }).success).toBe(
      false,
    );
    expect(
      journeyOnBehalfInputSchema.parse({ milestone: "ARRIVED", shipmentId: "shp-1", note: "a" }),
    ).toEqual({ milestone: "ARRIVED", shipmentId: "shp-1", note: "a" });
    expect(
      journeyOnBehalfInputSchema.parse({ milestone: "RETURNED", shipmentId: "shp-1", note: "a" }),
    ).toEqual({ milestone: "RETURNED", note: "a" });
    expect(
      journeyOnBehalfInputSchema.safeParse({ milestone: "IN_TRANSIT", note: "a" }).success,
    ).toBe(false);
  });
});

describe("journeyErrorMessage — mã lỗi hợp đồng P4 → câu tiếng Việt", () => {
  const err = (code: string, details?: Record<string, unknown>) =>
    new ApiError(409, code, "en", undefined, undefined, undefined, undefined, details);

  it("TRIP_SHIPMENTS_PENDING nêu tên các lô trong details.shipmentCodes", () => {
    const error = err("TRIP_SHIPMENTS_PENDING", { shipmentCodes: ["SO-1-S1", "SO-2-S1", 7] });
    expect(pendingShipmentCodesOf(error)).toEqual(["SO-1-S1", "SO-2-S1"]);
    expect(journeyErrorMessage(error)).toContain("SO-1-S1, SO-2-S1");
  });

  it("TRIP_SHIPMENTS_PENDING thiếu danh sách → câu chung của mã", () => {
    expect(journeyErrorMessage(err("TRIP_SHIPMENTS_PENDING"))).toBe(
      SHIPPING_ERROR_MESSAGES.TRIP_SHIPMENTS_PENDING,
    );
  });

  it.each([
    "TRIP_NOT_DEPARTED",
    "SHIPMENT_NOT_ON_TRIP",
    "SHIPMENT_ALREADY_SETTLED",
    "TRACKING_MILESTONE_ALREADY_RECORDED",
    "TRACKING_MILESTONE_LOAD_NOT_DISPATCHED",
  ] as const)("%s có câu tiếng Việt riêng, không lộ message tiếng Anh", (code) => {
    const message = journeyErrorMessage(err(code));
    expect(message).toBe(SHIPPING_ERROR_MESSAGES[code]);
    expect(message).not.toBe(SHIPPING_ERROR_MESSAGES.generic);
  });
});
