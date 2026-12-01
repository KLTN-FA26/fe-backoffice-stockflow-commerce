import { beforeEach, describe, expect, it } from "vitest";

import {
  clearCreatePlanRequestId,
  createPlanFingerprint,
  createPlanRequestId,
} from "../../request-ids";
import {
  blockedShipmentIds,
  companionsWithinKey,
  lockedDeliveryKey,
  selectableForAll,
  shipmentIdsToSend,
} from "./shipment-selection";

const rest = {
  warehouseId: "WH-HN-01",
  vehicleTypeIds: ["t-1"],
  selectionMode: "SINGLE_TYPE" as const,
  note: "",
};

beforeEach(() => {
  clearCreatePlanRequestId();
  window.sessionStorage.clear();
});

describe("shipmentIdsToSend", () => {
  it("normally drops shipments that are no longer candidates (another plan took them)", () => {
    expect(shipmentIdsToSend(["s-1", "s-2"], new Set(["s-1"]), rest)).toEqual(["s-1"]);
  });

  it("after a lost response (a requestId is remembered for this exact selection) it sends the WHOLE selection, so the BE replays the draft it already made", () => {
    // The first attempt created a DRAFT holding s-1 and s-2: they are not candidates any more
    createPlanRequestId(createPlanFingerprint({ ...rest, shipmentIds: ["s-1", "s-2"] }));
    expect(shipmentIdsToSend(["s-1", "s-2"], new Set(), rest)).toEqual(["s-1", "s-2"]);
  });

  it("a remembered requestId of a DIFFERENT selection does not switch the filter off", () => {
    createPlanRequestId(createPlanFingerprint({ ...rest, shipmentIds: ["s-1"] }));
    expect(shipmentIdsToSend(["s-1", "s-2"], new Set(["s-2"]), rest)).toEqual(["s-2"]);
  });

  it("once the create succeeded the remembered id is gone and filtering is back", () => {
    createPlanRequestId(createPlanFingerprint({ ...rest, shipmentIds: ["s-1"] }));
    clearCreatePlanRequestId();
    expect(shipmentIdsToSend(["s-1"], new Set(), rest)).toEqual([]);
  });
});

/**
 * VC-13 (HOP-DONG-API §1.11): tắt ghép đơn → một kế hoạch chỉ gồm hàng của một khách tới một địa chỉ. Khoá giao = khách +
 * phường + tỉnh + địa chỉ chuẩn hoá (BE gửi sẵn `deliveryKey`).
 */
describe("tắt ghép đơn — lô đầu tiên chọn khoá các lô khác khách / địa chỉ", () => {
  const A1 = { shipmentId: "s-a1", deliveryKey: "cus-a|w1|p1|12 le loi|" };
  const A2 = { shipmentId: "s-a2", deliveryKey: "cus-a|w1|p1|12 le loi|" };
  const A_OTHER = { shipmentId: "s-a3", deliveryKey: "cus-a|w2|p1|99 tran phu|" };
  const B = { shipmentId: "s-b1", deliveryKey: "cus-b|w1|p1|12 le loi|" };
  const OLD = { shipmentId: "s-old", deliveryKey: null };
  const all = [A1, A2, A_OTHER, B, OLD];

  it("chưa chọn gì / đang bật ghép đơn / chưa biết công tắc → không khoá", () => {
    expect(lockedDeliveryKey(all, new Set(), false)).toBeNull();
    expect(lockedDeliveryKey(all, new Set(["s-a1"]), true)).toBeNull();
    expect(lockedDeliveryKey(all, new Set(["s-a1"]), null)).toBeNull();
  });

  it("chọn một lô của khách A tại địa chỉ 1 → khoá cùng khách địa chỉ khác và khách khác; lô BE cũ (không khoá) để BE quyết", () => {
    const selected = new Set(["s-a1"]);
    const key = lockedDeliveryKey(all, selected, false);
    expect(key).toBe(A1.deliveryKey);
    expect([...blockedShipmentIds(all, selected, key)].sort()).toEqual(["s-a3", "s-b1"]);
  });

  it("lô đang chọn không bị khoá (vẫn bỏ chọn được)", () => {
    const selected = new Set(["s-a1", "s-b1"]);
    const key = lockedDeliveryKey(all, selected, false);
    expect(blockedShipmentIds(all, selected, key).has("s-b1")).toBe(false);
  });

  it("'Chọn tất cả' khi tắt: chỉ lô cùng khoá với lô đã chọn, chưa chọn thì cùng khoá lô đầu danh sách; khi bật: tất cả", () => {
    expect(selectableForAll(all, A1.deliveryKey, false)).toEqual(["s-a1", "s-a2", "s-old"]);
    expect(selectableForAll([B, A1, A2], null, false)).toEqual(["s-b1"]);
    expect(selectableForAll(all, null, true)).toEqual(all.map((c) => c.shipmentId));
  });
});

describe("lô đi cùng (D58 §2.H) khi tắt ghép đơn (VC-13)", () => {
  const RIDER = { shipmentId: "s-r", deliveryKey: "cus-a|w1|p1|12 le loi|" };
  const BATCH = { shipmentId: "s-b", deliveryKey: "cus-a|w1|p1|12 le loi|" };
  const STRAY = { shipmentId: "s-x", deliveryKey: "cus-a|w9|p1|khac|" };
  const OLD = { shipmentId: "s-o", deliveryKey: null };
  const all = [RIDER, BATCH, STRAY, OLD];

  it("cùng đơn → cùng khoá giao: lô đi cùng được thêm", () => {
    expect(companionsWithinKey(all, "s-r", ["s-b"], null, false)).toEqual(["s-b"]);
  });

  it("lô đi cùng khác khoá (với khoá đang khoá hoặc khoá của lô vừa chọn) không được tự thêm; BE cũ không khoá thì thêm", () => {
    expect(companionsWithinKey(all, "s-r", ["s-b", "s-x", "s-o"], null, false)).toEqual([
      "s-b",
      "s-o",
    ]);
    expect(companionsWithinKey(all, "s-r", ["s-x"], RIDER.deliveryKey, false)).toEqual([]);
  });

  it("bật ghép đơn / chưa biết công tắc → như trước, thêm hết", () => {
    expect(companionsWithinKey(all, "s-r", ["s-b", "s-x"], null, true)).toEqual(["s-b", "s-x"]);
    expect(companionsWithinKey(all, "s-r", ["s-b", "s-x"], null, null)).toEqual(["s-b", "s-x"]);
  });
});
