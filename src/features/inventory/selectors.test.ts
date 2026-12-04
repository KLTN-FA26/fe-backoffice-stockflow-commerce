import { describe, expect, it } from "vitest";

import {
  STOCK_ADJUSTMENT_REASON_LABELS,
  STOCK_ADJUSTMENT_REASONS,
  STOCK_MOVEMENT_LABELS,
  STOCK_MOVEMENT_TYPES,
} from "@/constants/inventory";

import {
  adjustmentReasonLabel,
  formatAdjustmentDelta,
  inventoryPageRange,
  movementTypeLabel,
  movementsWithStatus,
} from "./selectors";

describe("inventory pagination metadata", () => {
  it("uses backend total and zero-based page", () => {
    expect(
      inventoryPageRange({ items: Array(15).fill(null), page: 2, size: 15, totalElements: 50 }),
    ).toEqual({ first: 31, last: 45, total: 50 });
  });

  it("handles a partial final page", () => {
    expect(
      inventoryPageRange({ items: Array(5).fill(null), page: 3, size: 15, totalElements: 50 }),
    ).toEqual({ first: 46, last: 50, total: 50 });
  });

  it("does not show an inverted range when the page is empty", () => {
    expect(inventoryPageRange({ items: [], page: 4, size: 15, totalElements: 50 })).toEqual({
      first: 0,
      last: 0,
      total: 50,
    });
  });
});

describe("movement type label", () => {
  it.each(STOCK_MOVEMENT_TYPES)("localizes known %s", (type) => {
    expect(movementTypeLabel(type)).toBe(STOCK_MOVEMENT_LABELS[type]);
    expect(movementTypeLabel(type)).not.toBe(type);
  });

  it.each(["FUTURE_MOVEMENT_TYPE", "constructor"])("shows unknown %s verbatim", (type) => {
    expect(movementTypeLabel(type)).toBe(type);
  });

  describe("adjustment display helpers", () => {
    it.each(STOCK_ADJUSTMENT_REASONS)("localizes known reason %s", (reason) => {
      expect(adjustmentReasonLabel(reason)).toBe(STOCK_ADJUSTMENT_REASON_LABELS[reason]);
      expect(adjustmentReasonLabel(reason)).not.toBe(reason);
    });

    it.each(["FUTURE_REASON", "constructor"])("shows unknown reason %s verbatim", (reason) => {
      expect(adjustmentReasonLabel(reason)).toBe(reason);
    });

    // ADR-0011 (BE, issue #305): direction + the carton's nominalQty replace the signed quantityDelta.
    it.each([
      ["WRITE_OFF", 120, "−1 thùng (−120 cái)"],
      ["RESTOCK", 1200, "+1 thùng (+1.200 cái)"],
      ["WRITE_OFF", null, "−1 thùng"],
      ["FUTURE_DIRECTION", 120, "FUTURE_DIRECTION"],
    ])("reads %s of a %s-unit carton as %s", (direction, nominalQty, text) => {
      expect(formatAdjustmentDelta({ direction, nominalQty })).toBe(text);
    });
  });
});

describe("movementsWithStatus — lọc trạng thái trên trang đang xem", () => {
  const rows = [
    { id: 1, status: "AVAILABLE", toStatus: null },
    { id: 2, status: "QUARANTINE", toStatus: "AVAILABLE" },
    { id: 3, status: null, toStatus: "DAMAGED" },
  ];
  it("keeps a line whose status before or after matches; null keeps every line", () => {
    expect(movementsWithStatus(rows, "AVAILABLE").map((r) => r.id)).toEqual([1, 2]);
    expect(movementsWithStatus(rows, "DAMAGED").map((r) => r.id)).toEqual([3]);
    expect(movementsWithStatus(rows, null)).toHaveLength(3);
  });
});
