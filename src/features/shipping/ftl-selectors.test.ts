import { describe, expect, it } from "vitest";

import { dispatchedLoad, ftlLoad, pendingUnload } from "./__fixtures__/ftl-load";
import { apiLoad } from "./__fixtures__/load";
import {
  hasPendingUnloads,
  inProgressFirst,
  isAutoCancelled,
  hasWaybill,
  remainingMilestones,
  needsCarrierBookingCancel,
  pendingUnloadsOf,
} from "./ftl-selectors";

describe("ftl-selectors", () => {
  it("mốc hành trình còn phải ghi: mỗi loại một lần, theo thứ tự lấy hàng rồi đang giao (BR-36)", () => {
    const at = "2026-12-02T03:00:00Z";
    expect(remainingMilestones({})).toEqual(["PICKED_UP", "IN_TRANSIT"]);
    expect(remainingMilestones({ trackingMilestones: [] })).toEqual(["PICKED_UP", "IN_TRANSIT"]);
    expect(
      remainingMilestones({ trackingMilestones: [{ milestone: "IN_TRANSIT", reportedAt: at }] }),
    ).toEqual(["PICKED_UP"]);
    expect(
      remainingMilestones({
        trackingMilestones: [
          { milestone: "PICKED_UP", reportedAt: at },
          { milestone: "IN_TRANSIT", reportedAt: at },
        ],
      }),
    ).toEqual([]);
  });

  it("mã vận đơn: có khi chuỗi không rỗng", () => {
    expect(hasWaybill(apiLoad())).toBe(true);
    expect(hasWaybill(dispatchedLoad())).toBe(true);
    expect(hasWaybill(ftlLoad({ waybillNo: undefined }))).toBe(false);
    expect(hasWaybill({ waybillNo: "" })).toBe(false);
  });

  it("kiện cần dỡ: vắng = không có; có = chặn bàn giao", () => {
    expect(pendingUnloadsOf(apiLoad())).toEqual([]);
    expect(hasPendingUnloads(ftlLoad())).toBe(false);
    expect(hasPendingUnloads(ftlLoad({ pendingUnloads: [pendingUnload()] }))).toBe(true);
  });

  it("nhắc huỷ xe đã đặt: chỉ khi chuyến CANCELLED và BE đặt cờ", () => {
    expect(needsCarrierBookingCancel({ status: "CANCELLED", carrierBookingToCancel: true })).toBe(
      true,
    );
    expect(needsCarrierBookingCancel({ status: "CANCELLED", carrierBookingToCancel: false })).toBe(
      false,
    );
    expect(needsCarrierBookingCancel({ status: "CANCELLED" })).toBe(false);
    expect(needsCarrierBookingCancel({ status: "LOADING", carrierBookingToCancel: true })).toBe(
      false,
    );
  });

  it("huỷ tự động: lý do bắt đầu bằng 'auto-cancelled'", () => {
    expect(isAutoCancelled({ cancelReason: "auto-cancelled: nothing to carry - x" })).toBe(true);
    expect(isAutoCancelled({ cancelReason: "Auto-Cancelled: y" })).toBe(true);
    expect(isAutoCancelled({ cancelReason: "Hãng huỷ" })).toBe(false);
    expect(isAutoCancelled({})).toBe(false);
  });
});

describe("inProgressFirst (S20-3)", () => {
  it("puts loads being handled first, dispatched next, cancelled last, keeping the BE order inside a group", () => {
    const rows = [
      { id: "1", status: "CANCELLED" },
      { id: "2", status: "DISPATCHED" },
      { id: "3", status: "PLANNED" },
      { id: "4", status: "LOADING" },
      { id: "5", status: "PLANNED" },
      { id: "6", status: "VEHICLE_BOOKED" },
    ] as const;
    expect(inProgressFirst(rows).map((r) => r.id)).toEqual(["4", "6", "3", "5", "2", "1"]);
    expect(rows.map((r) => r.id)).toEqual(["1", "2", "3", "4", "5", "6"]);
  });
});
