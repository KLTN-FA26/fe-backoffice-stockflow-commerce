import { describe, expect, it } from "vitest";

import { FULFILLMENT_DELIVERY_CORRECTION_PERMISSIONS as CORRECTION } from "@/constants";

import { canCorrectOutcome, shipmentLifecycle } from "./shipment-lifecycle";

import type { ShipmentRow } from "./types";

const with_ = (...codes: string[]) => ({ can: (code: string) => codes.includes(code) });
const row = (status: ShipmentRow["status"]) => ({ status });

describe("canCorrectOutcome — Quản lý kho sửa kết quả giao (docs 09 §4.3 bước 10, §5.1)", () => {
  it("cần mã quyền sửa kết quả giao; không có thì không hiện, dù ở trạng thái nào", () => {
    expect(canCorrectOutcome(row("DELIVERED"), with_())).toBe(false);
    expect(canCorrectOutcome(row("DELIVERED"), with_("fulfillment-delivery-outcomes:UPDATE"))).toBe(
      false,
    );
  });

  it("có quyền: lô đã giao, đã giao có ngoại lệ hoặc giao thất bại", () => {
    const actor = with_(CORRECTION.update);
    expect(canCorrectOutcome(row("DELIVERED"), actor)).toBe(true);
    expect(canCorrectOutcome(row("DELIVERED_WITH_EXCEPTIONS"), actor)).toBe(true);
    expect(canCorrectOutcome(row("DELIVERY_FAILED"), actor)).toBe(true);
    for (const status of [
      "READY_TO_DISPATCH",
      "HANDED_OVER",
      "RETURNED",
      "CANCELLED",
      "UNKNOWN",
    ] as const) {
      expect(canCorrectOutcome(row(status), actor)).toBe(false);
    }
  });
});

describe("shipmentLifecycle — vòng đời ở đầu trang chi tiết lô", () => {
  it("lô đi đúng đường: Sẵn sàng xuất → Đã bàn giao → Đã giao, bước hiện tại theo trạng thái", () => {
    const flow = ["READY_TO_DISPATCH", "HANDED_OVER", "DELIVERED"];
    expect(shipmentLifecycle("READY_TO_DISPATCH")).toEqual({ steps: flow, current: 0 });
    expect(shipmentLifecycle("HANDED_OVER")).toEqual({ steps: flow, current: 1 });
    // Đã giao: qua hết (current = số bước)
    expect(shipmentLifecycle("DELIVERED")).toEqual({ steps: flow, current: 3 });
  });

  it("kết quả khác thay bước cuối: giao thất bại còn là bước hiện tại, hoàn về kho là đã xong", () => {
    expect(shipmentLifecycle("DELIVERY_FAILED")).toEqual({
      steps: ["READY_TO_DISPATCH", "HANDED_OVER", "DELIVERY_FAILED"],
      current: 2,
    });
    expect(shipmentLifecycle("RETURNED")).toEqual({
      steps: ["READY_TO_DISPATCH", "HANDED_OVER", "RETURNED"],
      current: 3,
    });
    // P5 (docs 09 §5.1): đã giao, có ngoại lệ là kết quả cuối
    expect(shipmentLifecycle("DELIVERED_WITH_EXCEPTIONS")).toEqual({
      steps: ["READY_TO_DISPATCH", "HANDED_OVER", "DELIVERED_WITH_EXCEPTIONS"],
      current: 3,
    });
  });

  it("huỷ là nhánh riêng ngay sau Sẵn sàng xuất", () => {
    expect(shipmentLifecycle("CANCELLED")).toEqual({
      steps: ["READY_TO_DISPATCH", "CANCELLED"],
      current: 2,
    });
  });
});
