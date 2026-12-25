/**
 * Tiến độ đơn theo đợt: schema = DTO BE `OrderProgressService.Progress` (trường null bị BE bỏ), và ô từng bước.
 */
import { describe, expect, it } from "vitest";

import { ORDER_PROGRESS_STEP_LABELS } from "@/constants/labels-quote-costing";
import { ORDER_PROGRESS_STEPS } from "@/constants/quote-costing";

import { orderProgressSchema } from "./order-progress-schemas";
import {
  batchStateLabel,
  batchWindowText,
  orderHolderText,
  orderStepView,
  stuckReasonLabel,
} from "./order-progress-selectors";

import type { OrderProgressStep } from "./order-progress-schemas";

const steps = (overrides: Partial<Record<string, Record<string, unknown>>> = {}) =>
  ORDER_PROGRESS_STEPS.map((key) => ({ key, state: "TODO", ...overrides[key] }));

/** Cả đơn nháp (batchId bị bỏ, seq 0) và một đợt đã ký — như BE gửi. */
const BE_ORDER_PROGRESS = {
  orderId: "0b6f7c1e-4c5d-4f1a-9a77-2f3e6f1d2a10",
  orderNumber: "SO-20260907-000431",
  orderStatus: "SHIPPED",
  batches: [
    {
      seq: 0,
      late: false,
      steps: steps({ CONTRACT: { state: "CURRENT", holder: { role: "SALES" } } }),
    },
    {
      batchId: "0b6f7c1e-0000-4f1a-9a77-000000000001",
      seq: 1,
      windowStart: "2026-12-20",
      windowEnd: "2026-12-23",
      state: "IN_DELIVERY",
      late: true,
      steps: steps({
        CONTRACT: { state: "DONE", at: "2026-12-01T02:00:00Z" },
        PRODUCTION: { state: "SKIPPED" },
        DEPARTED: {
          state: "CURRENT",
          holder: { role: "WAREHOUSE" },
          stuckReason: "HOLD_INVENTORY",
        },
        IN_TRANSIT: {
          state: "CURRENT",
          at: "2026-12-18T01:30:00Z",
          expectedAt: "2026-12-22",
          holder: { role: "DRIVER", userName: "Trần Văn Bình" },
        },
      }),
    },
  ],
};

describe("orderProgressSchema", () => {
  it("parses the BE shape, a whole-order batch with no id among them", () => {
    const parsed = orderProgressSchema.parse(BE_ORDER_PROGRESS);
    expect(parsed.batches[0]?.batchId).toBeUndefined();
    expect(parsed.batches[1]?.steps.filter((s) => s.state === "CURRENT")).toHaveLength(2);
  });

  it("refuses a state the BE does not send", () => {
    const bad = {
      ...BE_ORDER_PROGRESS,
      batches: [{ seq: 1, late: false, steps: [{ key: "CONTRACT", state: "LATE" }] }],
    };
    expect(orderProgressSchema.safeParse(bad).success).toBe(false);
  });

  it("every step key has a label", () => {
    for (const key of ORDER_PROGRESS_STEPS) expect(ORDER_PROGRESS_STEP_LABELS[key]).toBeTruthy();
  });
});

describe("orderStepView", () => {
  const view = (step: Partial<OrderProgressStep> & Pick<OrderProgressStep, "state">) =>
    orderStepView({ key: "IN_TRANSIT", ...step });

  it("done: the moment; done without one: nothing", () => {
    expect(view({ state: "DONE", at: "2026-12-01T02:00:00Z" }).lines).toEqual(["01/12/2026 09:00"]);
    expect(view({ state: "DONE" }).lines).toEqual([]);
  });

  it("current: holder with name, since, expected day", () => {
    expect(
      view({
        state: "CURRENT",
        at: "2026-12-18T01:30:00Z",
        expectedAt: "2026-12-22",
        holder: { role: "DRIVER", userName: "Trần Văn Bình" },
      }),
    ).toEqual({
      key: "IN_TRANSIT",
      label: "Đang giao",
      state: "CURRENT",
      lines: ["Tài xế · Trần Văn Bình", "Từ 18/12/2026 08:30", "Dự kiến 22/12/2026"],
    });
  });

  it("todo keeps the expected day; skipped shows nothing", () => {
    expect(view({ state: "TODO", expectedAt: "2026-12-22" }).lines).toEqual(["Dự kiến 22/12/2026"]);
    expect(view({ state: "SKIPPED", expectedAt: "2026-12-22" }).lines).toEqual([]);
  });

  it("stuck reason becomes a short red note", () => {
    expect(view({ state: "CURRENT", stuckReason: "SHIPPING_WAREHOUSE_NOT_CHOSEN" }).alert).toBe(
      "Chưa chọn kho",
    );
  });
});

describe("labels never show a raw code", () => {
  it("stuck reasons: known, unknown hold, unknown other", () => {
    expect(stuckReasonLabel("HOLD_CREDIT")).toBe("Giữ: công nợ");
    expect(stuckReasonLabel("PO_NEEDED")).toBe("Cần đơn sản xuất");
    expect(stuckReasonLabel("HOLD_NEW_KIND")).toBe("Đơn bị giữ");
    expect(stuckReasonLabel("SOMETHING_NEW")).toBe("Đang vướng");
  });

  it("holder, batch state and window", () => {
    expect(orderHolderText(null)).toBeNull();
    expect(orderHolderText({ role: "WAREHOUSE" })).toBe("Kho");
    expect(orderHolderText({ role: "ROBOT" })).toBeNull();
    expect(batchStateLabel("IN_DELIVERY")).toBe("Đang giao");
    expect(batchStateLabel(undefined)).toBeNull();
    expect(batchStateLabel("NEW_STATE")).toBeNull();
    expect(batchWindowText({ windowStart: "2026-12-20", windowEnd: "2026-12-23" })).toBe(
      "20/12/2026 – 23/12/2026",
    );
    expect(batchWindowText({})).toBeNull();
  });
});
