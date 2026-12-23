import { describe, expect, it } from "vitest";

import {
  editBodyOf,
  editValuesOf,
  hasCapacityWarning,
  matchesProductionOrder,
  productionOrderTotals,
  receivingWarehouseCode,
  shortageFromMessage,
} from "../selectors";
import { productionOrder } from "../__fixtures__/production-order";

describe("production order selectors", () => {
  it("cộng bốn số thùng (đặt, chờ kho đếm, đã nhập, còn phải làm) và tổng cái của các dòng", () => {
    const order = productionOrder();
    const [first, ...rest] = order.lines;
    if (!first) throw new Error("fixture không có dòng");
    const lines = [
      { ...first, receivedCartons: 3, awaitingReceiptCartons: 5, remainingCartons: 2 },
      ...rest,
    ];
    expect(productionOrderTotals({ ...order, lines })).toEqual({
      cartons: 14,
      awaitingReceiptCartons: 5,
      receivedCartons: 3,
      remainingCartons: 6,
      totalUnits: 596,
    });
  });

  it("BR-25: cảnh báo khi vượt dự kiến hoặc vượt nếu duyệt hết; không có bảng thì không cảnh báo", () => {
    const base = productionOrder();
    expect(hasCapacityWarning(base)).toBe(false);
    const capacity = base.capacity ? { ...base.capacity, exceedsIfAllApproved: true } : null;
    expect(hasCapacityWarning(productionOrder({ capacity }))).toBe(true);
    expect(hasCapacityWarning(productionOrder({ capacity: null }))).toBe(false);
    expect(receivingWarehouseCode(productionOrder({ capacity: null }))).toBeNull();
  });

  it("body PUT chỉ gồm dòng đổi số thùng hoặc yêu cầu đóng gói", () => {
    const order = productionOrder();
    const values = editValuesOf(order);
    values.lines[0] = { ...values.lines[0], cartons: "8" };
    const body = editBodyOf(order, values);
    expect(body.lines).toEqual([
      { orderLineId: "ol-1", cartons: 8, packingRequirements: undefined },
    ]);
  });

  it("lý do tắt duyệt mẫu chỉ gửi khi đang tắt", () => {
    const order = productionOrder();
    const on = editBodyOf(order, { ...editValuesOf(order), sampleWaiverReason: "x" });
    expect(on.sampleWaiverReason).toBeUndefined();
    const off = editBodyOf(order, {
      ...editValuesOf(order),
      sampleApprovalRequired: false,
      sampleWaiverReason: "Đã in mẫu ở đơn trước",
    });
    expect(off.sampleWaiverReason).toBe("Đã in mẫu ở đơn trước");
  });

  it("tìm trong trang theo mã hoặc SKU, không phân biệt hoa thường", () => {
    expect(matchesProductionOrder(productionOrder(), "cup-002")).toBe(true);
    expect(matchesProductionOrder(productionOrder(), "prd-2026")).toBe(true);
    expect(matchesProductionOrder(productionOrder(), "khác")).toBe(false);
  });

  it("đọc số thùng còn thiếu từ message 409 EXCEEDS_SHORTAGE", () => {
    expect(shortageFromMessage("Batch 2 lacks 6 carton(s) of CUS-TEE-001")).toBe(6);
    expect(shortageFromMessage("other")).toBeNull();
  });
});
