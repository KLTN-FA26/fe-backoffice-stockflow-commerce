import { describe, expect, it } from "vitest";

import {
  binOptionLabel,
  cartonsToPutAway,
  chosenBin,
  heldOrderProgress,
  lpnsToScan,
  orderStatusDisplay,
  putawayRowState,
} from "../redelivery-selectors";
import { trip, tripCarton } from "./trip-fixtures";

import type { BinOption, CartonBinOptions, HeldOrder } from "../types";

const opt = (
  locationCode: string,
  assigned = false,
  freeVolumeM3: number | null = 0.5,
): BinOption => ({
  locationCode,
  reason: "EMPTY",
  freeVolumeM3,
  freeWeightKg: null,
  assigned,
});
const options = (
  list: BinOption[],
  assignedLocationCode: string | null = null,
): CartonBinOptions => ({
  putawayTaskId: "t-1",
  lpn: "LPN-1",
  assignedLocationCode,
  cartonVolumeM3: 0.036,
  options: list,
});

describe("redelivery selectors (WF-05 giao lại, 2026-12-02)", () => {
  it("chosenBin: ô kệ BE đã gán (gợi ý mặc định / vừa chọn) trước, không thì ô xếp hạng đầu; không có → null", () => {
    expect(
      chosenBin({ assignedLocationCode: "B" }, options([opt("A"), opt("B", true)]))?.locationCode,
    ).toBe("B");
    expect(
      chosenBin({ assignedLocationCode: null }, options([opt("A"), opt("B")]))?.locationCode,
    ).toBe("A");
    expect(chosenBin({ assignedLocationCode: "B" }, options([]))).toBeNull();
    expect(chosenBin({ assignedLocationCode: null }, undefined)).toBeNull();
  });

  it("binOptionLabel: mã + sức chứa còn lại (m³); khu OVERFLOW nói rõ", () => {
    expect(binOptionLabel(opt("A-01", false, 0.85))).toBe("A-01 · còn 0,85 m³");
    expect(binOptionLabel(opt("A-01", false, null))).toBe("A-01");
    expect(binOptionLabel({ ...opt("OVF"), reason: "OVERFLOW" })).toContain("OVERFLOW");
  });

  it("putawayRowState: chỉ PLACED khi BE xác nhận; đang gửi → PROCESSING; lỗi → FAILED", () => {
    expect(putawayRowState({ status: "ON_CART" }, { processing: false, error: null })).toBe(
      "WAITING",
    );
    expect(putawayRowState({ status: "ON_CART" }, { processing: true, error: null })).toBe(
      "PROCESSING",
    );
    expect(putawayRowState({ status: "ON_CART" }, { processing: false, error: "x" })).toBe(
      "FAILED",
    );
    expect(putawayRowState({ status: "PLACED" }, { processing: true, error: "x" })).toBe("PLACED");
    expect(putawayRowState({ status: "RETURNED" }, { processing: false, error: null })).toBe(
      "RETURNED",
    );
  });

  it("cartonsToPutAway: chỉ thùng còn trên xe (Cất toàn bộ bỏ thùng đã cất)", () => {
    const t = trip({
      cartons: [
        tripCarton({ lpn: "A", status: "PLACED" }),
        tripCarton({ lpn: "B", status: "ON_CART" }),
        tripCarton({ lpn: "C", status: "RETURNED" }),
      ],
    });
    expect(cartonsToPutAway(t).map((c) => c.lpn)).toEqual(["B"]);
  });

  it("lpnsToScan + heldOrderProgress: Quét tất cả bỏ thùng đã quét và thùng chuyến khác", () => {
    const order: Pick<HeldOrder, "cartons" | "eligible" | "onThisTrip"> = {
      eligible: 2,
      onThisTrip: 1,
      cartons: [
        {
          putawayTaskId: "1",
          lpn: "A",
          sku: "S",
          quantity: 1,
          locationCode: "D",
          state: "ELIGIBLE",
        },
        {
          putawayTaskId: "2",
          lpn: "B",
          sku: "S",
          quantity: 1,
          locationCode: "D",
          state: "ON_THIS_TRIP",
        },
        {
          putawayTaskId: "3",
          lpn: "C",
          sku: "S",
          quantity: 1,
          locationCode: "D",
          state: "ON_ANOTHER_TRIP",
        },
        {
          putawayTaskId: "4",
          lpn: "E",
          sku: "S",
          quantity: 1,
          locationCode: "D",
          state: "ELIGIBLE",
        },
      ],
    };
    expect(lpnsToScan(order)).toEqual(["A", "E"]);
    expect(heldOrderProgress(order)).toEqual({ scanned: 1, total: 3 });
  });

  it("orderStatusDisplay: mã BE → mã hiển thị chung; mã lạ giữ nguyên", () => {
    expect(orderStatusDisplay("ON_HOLD")).toBe("On Hold");
    expect(orderStatusDisplay("SOMETHING")).toBe("SOMETHING");
  });
});
