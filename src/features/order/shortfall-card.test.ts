/**
 * Thẻ "Giao thiếu N thùng" — DTO, vòng đời §5.8, gating (GT-43: Chọn hướng xử lý / Thực hiện, không còn Huỷ bớt), thân lệnh
 * `/execution`, câu ngưỡng (docs 17 §4.16; hợp đồng API P8 §L1).
 */
import { describe, expect, it } from "vitest";

import { ORDER_PERMISSIONS, SHORTFALL_CARD_STATUSES } from "@/constants";

import {
  SHORTFALL_TRANSITIONS,
  allowedShortfallActions,
  chosenLabel,
  makeUpPending,
  mayHaveShortfallCards,
  shortfallExecutionRequest,
  thresholdText,
} from "./shortfall-card-lifecycle";
import { buildShortfallChoiceSchema, shortfallCardSchema } from "./shortfall-card-schemas";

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
    { choice: "MAKE_UP_WITH_NEXT_BATCH", available: true, targetBatchSeq: 2, targetBatchId: "b-2" },
    { choice: "MAKE_UP_SEPARATE", available: true },
    { choice: "REDUCE", available: true },
    { choice: "TELEPORT", available: true },
  ],
  choice: "MAKE_UP_WITH_NEXT_BATCH",
  choiceSource: "SALES",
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
  it("P8 §L1: options[].targetBatchId đọc được; vắng → null", () => {
    expect(card.options.map((option) => option.targetBatchId)).toEqual(["b-2", null, null]);
  });
  it("trạng thái lạ → UNKNOWN (không thao tác)", () => {
    expect(shortfallCardSchema.parse({ ...RAW, status: "ARCHIVED" }).status).toBe("UNKNOWN");
  });
});

describe("SHORTFALL_TRANSITIONS (docs 17 §5.8)", () => {
  it("đủ trạng thái; GT-43: Sent → Executed (Sale chọn + thực hiện) / Answered / …; Answered → Executed / …", () => {
    expect(Object.keys(SHORTFALL_TRANSITIONS).sort()).toEqual(
      [...SHORTFALL_CARD_STATUSES, "UNKNOWN"].sort(),
    );
    expect(SHORTFALL_TRANSITIONS.SENT).toEqual(["EXECUTED", "ANSWERED", "SUPERSEDED", "EXPIRED"]);
    expect(SHORTFALL_TRANSITIONS.ANSWERED).toEqual(["EXECUTED", "SUPERSEDED", "EXPIRED"]);
  });
  it("Executed / Superseded / Expired là cuối", () => {
    for (const status of ["EXECUTED", "SUPERSEDED", "EXPIRED", "UNKNOWN"] as const) {
      expect(SHORTFALL_TRANSITIONS[status]).toEqual([]);
    }
  });
});

describe("allowedShortfallActions — 3 vai (GT-43)", () => {
  const sent = { ...card, status: "SENT" as const, choice: null };
  it("Sale + thẻ Answered → Thực hiện", () => {
    expect(allowedShortfallActions(card, SALES)).toEqual(["execute"]);
  });
  it("Sale + thẻ Sent → Chọn hướng xử lý (khách không chọn)", () => {
    expect(allowedShortfallActions(sent, SALES)).toEqual(["choose"]);
  });
  it("thẻ Sent không còn hướng nào làm được → không nút", () => {
    const options = card.options.map((option) => ({ ...option, available: false }));
    expect(allowedShortfallActions({ ...sent, options }, SALES)).toEqual([]);
  });
  it("Quản lý kho / Kế toán (không có quyền quyết) → không nút", () => {
    for (const status of ["SENT", "ANSWERED"] as const) {
      expect(allowedShortfallActions({ ...card, status }, WAREHOUSE_MANAGER)).toEqual([]);
      expect(allowedShortfallActions({ ...card, status }, ACCOUNTANT)).toEqual([]);
    }
  });
  it("hướng đã chọn không còn làm được (đợt sau vừa release) → không thực hiện", () => {
    const options = card.options.map((option) =>
      option.choice === "MAKE_UP_WITH_NEXT_BATCH" ? { ...option, available: false } : option,
    );
    expect(allowedShortfallActions({ ...card, options }, SALES)).toEqual([]);
  });
  it("đã thực hiện bằng bớt → không nút (bớt là cuối cùng, không còn Huỷ bớt)", () => {
    const reduced = {
      ...card,
      status: "EXECUTED" as const,
      choice: "REDUCE" as const,
    };
    expect(allowedShortfallActions(reduced, SALES)).toEqual([]);
  });
  it.each(["SUPERSEDED", "EXPIRED", "UNKNOWN"] as const)("thẻ %s → không nút", (status) => {
    expect(allowedShortfallActions({ ...card, status }, SALES)).toEqual([]);
  });
});

describe("lệnh /execution (P8 §L1)", () => {
  const sent = { ...card, status: "SENT" as const, choice: null };
  it("thẻ Sent: gửi choice; kèm đợt sau → targetBatchId của lựa chọn đó", () => {
    expect(shortfallExecutionRequest(sent, "MAKE_UP_WITH_NEXT_BATCH")).toEqual({
      version: 4,
      choice: "MAKE_UP_WITH_NEXT_BATCH",
      targetBatchId: "b-2",
    });
    expect(shortfallExecutionRequest(sent, "REDUCE")).toEqual({ version: 4, choice: "REDUCE" });
  });
  it("thẻ Answered: chỉ version (thực hiện như đã chọn sẵn)", () => {
    expect(shortfallExecutionRequest(card, "REDUCE")).toEqual({ version: 4 });
  });
  it("chọn hướng: bắt buộc, và phải là hướng còn làm được", () => {
    const schema = buildShortfallChoiceSchema(
      card.options.map((option) =>
        option.choice === "MAKE_UP_WITH_NEXT_BATCH" ? { ...option, available: false } : option,
      ),
    );
    expect(schema.safeParse({ choice: null }).success).toBe(false);
    expect(schema.safeParse({ choice: "MAKE_UP_WITH_NEXT_BATCH" }).success).toBe(false);
    expect(schema.safeParse({ choice: "REDUCE" }).success).toBe(true);
  });
});

describe("nhãn thuần", () => {
  it("hướng đã chọn có số đợt", () => {
    expect(chosenLabel(card)).toBe("Giao bù kèm đợt 2");
  });
  it("ngưỡng: trên / dưới / hợp đồng cũ (GT-27) / không có dung sai", () => {
    expect(thresholdText(card)).toMatch(/Trên ngưỡng: Sale chọn hướng/);
    expect(thresholdText({ ...card, aboveThreshold: false })).toMatch(/Trong ngưỡng/);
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
});
