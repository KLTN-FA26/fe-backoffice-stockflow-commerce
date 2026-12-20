/**
 * Tiến độ yêu cầu báo giá: schema = DTO BE `QuoteRequestProgressResponse.Staff` (trường null bị BE bỏ), và ô từng bước.
 */
import { describe, expect, it } from "vitest";

import { QUOTE_REQUEST_PROGRESS_STEP_LABELS } from "@/constants/labels-quote-costing";
import { QUOTE_REQUEST_PROGRESS_STEPS } from "@/constants/quote-costing";

import { quoteRequestProgressSchema } from "../progress-schemas";
import { holderText, quoteRequestStepView } from "../progress-selectors";

/** Như BE gửi khi một thiết kế chờ giá vốn quá hạn: null bị bỏ (`non_null`). */
const BE_QUOTE_REQUEST_PROGRESS = {
  requestId: "0q000000-0000-7000-8000-000000000002",
  requestStatus: "OPEN",
  steps: [
    {
      key: "SALES_REVIEW",
      state: "DONE",
      holder: { role: "SALES" },
      overdue: false,
      done: 3,
      total: 3,
    },
    {
      key: "TECHNICAL_REVIEW",
      state: "DONE",
      holder: { role: "PRODUCTION_COORDINATOR" },
      overdue: false,
      done: 3,
      total: 3,
    },
    // HOP-DONG-API §10: Sale chốt yêu cầu xin giá, Điều phối khoá phương án, rồi mới đến giá vốn
    { key: "SALES_CONFIRM", state: "DONE", holder: { role: "SALES" }, overdue: false },
    {
      key: "ROUTING",
      state: "DONE",
      holder: { role: "PRODUCTION_COORDINATOR" },
      overdue: false,
    },
    {
      key: "COSTING",
      state: "CURRENT",
      holder: { role: "ACCOUNTANT" },
      since: "2026-12-16T02:00:00Z",
      overdue: true,
      done: 2,
      total: 3,
    },
    {
      key: "DRAFTING",
      state: "TODO",
      holder: { role: "SALES", userName: "Phan Thị Ngọc" },
      overdue: false,
    },
    { key: "PRICE_REVIEW", state: "TODO", holder: { role: "SALES_MANAGER" }, overdue: false },
    { key: "SENT", state: "TODO", holder: { role: "CUSTOMER" }, overdue: false },
    { key: "CUSTOMER_ANSWER", state: "TODO", holder: { role: "SALES" }, overdue: false },
  ],
};

describe("quoteRequestProgressSchema", () => {
  it("parses the BE shape with nulls left out", () => {
    const parsed = quoteRequestProgressSchema.parse(BE_QUOTE_REQUEST_PROGRESS);
    expect(parsed.steps.map((s) => s.key)).toEqual([...QUOTE_REQUEST_PROGRESS_STEPS]);
    expect(parsed.quoteId).toBeUndefined();
  });

  it("refuses a step key the BE does not send", () => {
    const bad = {
      ...BE_QUOTE_REQUEST_PROGRESS,
      steps: [{ key: "SHIPPING", state: "DONE", holder: { role: "SALES" }, overdue: false }],
    };
    expect(quoteRequestProgressSchema.safeParse(bad).success).toBe(false);
  });

  it("every step key has a label", () => {
    for (const key of QUOTE_REQUEST_PROGRESS_STEPS)
      expect(QUOTE_REQUEST_PROGRESS_STEP_LABELS[key]).toBeTruthy();
  });
});

describe("quoteRequestStepView", () => {
  const steps = quoteRequestProgressSchema.parse(BE_QUOTE_REQUEST_PROGRESS).steps;

  it("a current step: done/total, holder, since, overdue", () => {
    const step = steps[4];
    if (!step) throw new Error("fixture");
    expect(quoteRequestStepView(step)).toEqual({
      key: "COSTING",
      label: "Giá vốn",
      state: "CURRENT",
      lines: ["2/3", "Kế toán", "Từ 16/12/2026 09:00"],
      alert: "Quá hạn",
    });
  });

  it("a step not reached shows no holder; a skipped review shows nothing but its state", () => {
    const todo = steps[5];
    if (!todo) throw new Error("fixture");
    expect(quoteRequestStepView(todo).lines).toEqual([]);
    expect(
      quoteRequestStepView({ ...todo, key: "PRICE_REVIEW", state: "SKIPPED", done: 1, total: 2 })
        .lines,
    ).toEqual([]);
  });

  it("the answer step names the customer's answer; an unknown outcome is not shown raw", () => {
    const base = {
      key: "CUSTOMER_ANSWER",
      state: "CURRENT",
      holder: { role: "SALES" },
      overdue: false,
    } as const;
    expect(quoteRequestStepView({ ...base, outcome: "CHANGES_REQUESTED" }).lines).toContain(
      "Khách xin sửa",
    );
    expect(quoteRequestStepView({ ...base, outcome: "SOMETHING" }).lines).toEqual(["Sales"]);
  });

  it("holder: role with the salesperson's name; an unknown role leaves only the name", () => {
    expect(holderText({ role: "SALES", userName: "Phan Thị Ngọc" })).toBe("Sales · Phan Thị Ngọc");
    expect(holderText({ role: "ROBOT", userName: "X" })).toBe("X");
    expect(holderText({ role: "ROBOT" })).toBeNull();
  });
});
