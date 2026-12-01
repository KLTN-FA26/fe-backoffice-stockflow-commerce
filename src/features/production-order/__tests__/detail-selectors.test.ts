import { describe, expect, it } from "vitest";

import { PRODUCTION_ORDER_STATUS_LABELS as S } from "@/constants";

import { daysBetween, productionOrderLifecycle } from "../detail-selectors";
import { productionOrder } from "../__fixtures__/production-order";

describe("productionOrderLifecycle (docs 17 §5.3)", () => {
  it("không cần duyệt mẫu → bỏ bước Chờ duyệt mẫu in; Nháp là bước 0", () => {
    const view = productionOrderLifecycle(productionOrder({ sampleApprovalRequired: false }));
    expect(view.steps).not.toContain(S.SAMPLE_PENDING);
    expect(view.steps[0]).toBe(S.DRAFT);
    expect(view.current).toBe(0);
  });

  it("cần duyệt mẫu → có bước Chờ duyệt mẫu in, Đang sản xuất đứng sau nó", () => {
    const view = productionOrderLifecycle(
      productionOrder({ status: "IN_PRODUCTION", sampleApprovalRequired: true }),
    );
    expect(view.steps[view.current]).toBe(S.IN_PRODUCTION);
    expect(view.steps[view.current - 1]).toBe(S.SAMPLE_PENDING);
  });

  it("Đã nhập kho đủ → mọi bước đã qua; Chờ duyệt (đơn cũ) đứng ở Nháp", () => {
    const received = productionOrderLifecycle(productionOrder({ status: "RECEIVED" }));
    expect(received.current).toBe(received.steps.length);
    expect(productionOrderLifecycle(productionOrder({ status: "PENDING_APPROVAL" })).current).toBe(
      0,
    );
  });

  it("Huỷ sau khi gửi → các bước tới Đã gửi rồi bước cuối Đã huỷ đang chọn", () => {
    const view = productionOrderLifecycle(
      productionOrder({
        status: "CANCELLED",
        history: [
          { to: "DRAFT", at: "2026-11-20T01:00:00Z" },
          { from: "DRAFT", to: "SENT", at: "2026-11-20T02:00:00Z" },
          { from: "SENT", to: "CANCELLED", at: "2026-11-21T02:00:00Z" },
        ],
      }),
    );
    expect(view.steps).toEqual([S.DRAFT, S.SENT, S.CANCELLED]);
    expect(view.current).toBe(2);
  });

  it("Đóng mà không có lịch sử → Nháp rồi Đã đóng", () => {
    const view = productionOrderLifecycle(productionOrder({ status: "CLOSED", history: [] }));
    expect(view.steps).toEqual([S.DRAFT, S.CLOSED]);
  });
});

describe("daysBetween", () => {
  it("dương khi sau, âm khi trước", () => {
    expect(daysBetween("2026-12-01", "2026-12-11")).toBe(10);
    expect(daysBetween("2026-12-11", "2026-12-09")).toBe(-2);
  });
});
