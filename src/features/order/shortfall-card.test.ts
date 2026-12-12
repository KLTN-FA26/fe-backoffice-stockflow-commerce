/** Thẻ "Giao thiếu N thùng" — DTO, vòng đời §5.8, gating (Thực hiện / Huỷ bớt), câu ngưỡng (docs 17 §4.16). */
import { describe, expect, it } from "vitest";

import { ORDER_PERMISSIONS, SHORTFALL_CARD_STATUSES } from "@/constants";

import {
  SHORTFALL_TRANSITIONS,
  allowedShortfallActions,
  chosenLabel,
  makeUpPending,
  mayHaveShortfallCards,
  thresholdText,
} from "./shortfall-card-lifecycle";
import { reductionReversalSchema, shortfallCardSchema } from "./shortfall-card-schemas";

import type { PermissionCode } from "@/lib/auth";

const checker = (codes: readonly PermissionCode[]) => (code: PermissionCode) =>
  codes.includes(code);
const SALES = checker([ORDER_PERMISSIONS.read, ORDER_PERMISSIONS.hold]);
const WAREHOUSE_MANAGER = checker([ORDER_PERMISSIONS.read, ORDER_PERMISSIONS.release]);
const ACCOUNTANT = checker([ORDER_PERMISSIONS.read]);

const RAW = {
  cardId: "card-1",
  code: "GT-0001",
  orderId: "o-1",
  orderNumber: "SO-1",
  shipmentId: "s-1",
  shipmentCode: "SH-1",
  deliveryBatchSeq: 1,
  status: "ANSWERED",
  missingCartons: 3,
  thresholdPercent: 2,
  thresholdCartons: 2,
  aboveThreshold: true,
  legacyContract: false,
  lines: [
    {
      orderLineId: "l-1",
      sku: "SKU-1",
      shipmentCartons: 100,
      receivedCartons: 97,
      missingCartons: 3,
      reasons: ["WET", "MISSING"],
    },
  ],
  options: [
    { choice: "MAKE_UP_WITH_NEXT_BATCH", available: true, targetBatchSeq: 2 },
    { choice: "MAKE_UP_SEPARATE", available: true },
    { choice: "REDUCE", available: true },
    { choice: "TELEPORT", available: true },
  ],
  choice: "MAKE_UP_WITH_NEXT_BATCH",
  choiceSource: "CUSTOMER",
  chooseDueOn: "2026-12-19",
  version: 4,
};
const card = shortfallCardSchema.parse(RAW);

describe("shortfallCardSchema", () => {
  it("hướng lạ bị bỏ; ô vắng → null / rỗng", () => {
    expect(card.options.map((option) => option.choice)).toEqual([
      "MAKE_UP_WITH_NEXT_BATCH",
      "MAKE_UP_SEPARATE",
      "REDUCE",
    ]);
    expect(card.reductionId).toBeNull();
    expect(card.lines[0]?.productName).toBeNull();
  });
  it("trạng thái lạ → UNKNOWN (không thao tác)", () => {
    expect(shortfallCardSchema.parse({ ...RAW, status: "ARCHIVED" }).status).toBe("UNKNOWN");
  });
});

describe("SHORTFALL_TRANSITIONS (docs 17 §5.8)", () => {
  it("đủ trạng thái; Sent → Answered / Superseded / Expired; Answered → Executed / …", () => {
    expect(Object.keys(SHORTFALL_TRANSITIONS).sort()).toEqual(
      [...SHORTFALL_CARD_STATUSES, "UNKNOWN"].sort(),
    );
    expect(SHORTFALL_TRANSITIONS.SENT).toEqual(["ANSWERED", "SUPERSEDED", "EXPIRED"]);
    expect(SHORTFALL_TRANSITIONS.ANSWERED).toEqual(["EXECUTED", "SUPERSEDED", "EXPIRED"]);
  });
  it("Executed / Superseded / Expired là cuối", () => {
    for (const status of ["EXECUTED", "SUPERSEDED", "EXPIRED", "UNKNOWN"] as const) {
      expect(SHORTFALL_TRANSITIONS[status]).toEqual([]);
    }
  });
});

describe("allowedShortfallActions — 3 vai", () => {
  it("Sale + thẻ Answered → Thực hiện", () => {
    expect(allowedShortfallActions(card, SALES)).toEqual(["execute"]);
  });
  it("Quản lý kho / Kế toán (không có quyền quyết) → không nút", () => {
    expect(allowedShortfallActions(card, WAREHOUSE_MANAGER)).toEqual([]);
    expect(allowedShortfallActions(card, ACCOUNTANT)).toEqual([]);
  });
  it("thẻ Sent (khách chưa chọn) → không thực hiện được", () => {
    expect(allowedShortfallActions({ ...card, status: "SENT", choice: null }, SALES)).toEqual([]);
  });
  it("hướng đã chọn không còn làm được (đợt sau vừa release) → không thực hiện", () => {
    const options = card.options.map((option) =>
      option.choice === "MAKE_UP_WITH_NEXT_BATCH" ? { ...option, available: false } : option,
    );
    expect(allowedShortfallActions({ ...card, options }, SALES)).toEqual([]);
  });
  it("đã thực hiện bằng bớt, bớt chưa huỷ → Huỷ bớt; đã huỷ → không", () => {
    const reduced = {
      ...card,
      status: "EXECUTED" as const,
      choice: "REDUCE" as const,
      reductionId: "r-1",
    };
    expect(allowedShortfallActions(reduced, SALES)).toEqual(["reverse"]);
    expect(
      allowedShortfallActions({ ...reduced, reductionReversedAt: "2026-12-12T00:00:00Z" }, SALES),
    ).toEqual([]);
    expect(allowedShortfallActions({ ...reduced, choice: "MAKE_UP_SEPARATE" }, SALES)).toEqual([]);
  });
  it.each(["SUPERSEDED", "EXPIRED", "UNKNOWN"] as const)("thẻ %s → không nút", (status) => {
    expect(allowedShortfallActions({ ...card, status }, SALES)).toEqual([]);
  });
});

describe("nhãn thuần", () => {
  it("hướng đã chọn có số đợt", () => {
    expect(chosenLabel(card)).toBe("Giao bù kèm đợt 2");
  });
  it("ngưỡng: trên / dưới / hợp đồng cũ (GT-27) / không có dung sai", () => {
    expect(thresholdText(card)).toMatch(/trên ngưỡng/);
    expect(thresholdText({ ...card, aboveThreshold: false })).toMatch(/trong ngưỡng/);
    expect(thresholdText({ ...card, legacyContract: true })).toMatch(/trước 10\/12\/2026/);
    expect(thresholdText({ ...card, thresholdPercent: null })).toMatch(/không có dung sai/);
  });
  it("chỉ đơn có shipment Delivered with Exceptions mới tải thẻ", () => {
    expect(mayHaveShortfallCards({ shipments: [{ status: "DELIVERED_WITH_EXCEPTIONS" }] })).toBe(
      true,
    );
    expect(mayHaveShortfallCards({ shipments: [{ status: "DELIVERED" }] })).toBe(false);
  });
  it("P7c chưa có: giao bù đã thực hiện mà chưa có shipment → 'chờ tạo lô giao bù'; có shipment / bớt → không", () => {
    const executed = { ...card, status: "EXECUTED" as const };
    expect(makeUpPending(executed)).toBe(true);
    expect(makeUpPending({ ...executed, makeUpShipmentId: "s-9" })).toBe(false);
    expect(makeUpPending({ ...executed, choice: "REDUCE" })).toBe(false);
    expect(makeUpPending(card)).toBe(false);
  });

  it("huỷ bớt: lý do bắt buộc", () => {
    expect(reductionReversalSchema.safeParse({ reason: "" }).success).toBe(false);
  });
});
