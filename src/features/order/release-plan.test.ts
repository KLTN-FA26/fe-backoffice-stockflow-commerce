import { describe, expect, it } from "vitest";

import { ORDER_RELEASE_LABELS, ORDER_RELEASE_PLAN_LABELS } from "@/constants";

import { releasePlanView } from "./release-plan";
import { releaseWarningsSchema } from "./release-schemas";

const planOf = (plan: Record<string, unknown>) => releaseWarningsSchema.parse({ plan }).plan;

describe("releaseWarningsSchema.plan (D58 §3.5)", () => {
  it("BE cũ không có plan → null; kind lạ → UNKNOWN; mảng vắng → rỗng", () => {
    expect(releaseWarningsSchema.parse({}).plan).toBeUndefined();
    expect(planOf({ kind: "TELEPORT" })?.kind).toBe("UNKNOWN");
    expect(planOf({ kind: "BATCH" })?.receiptNumbers).toEqual([]);
  });
});

describe("releasePlanView — hộp thoại release theo plan (§2.F)", () => {
  it("không có plan / ORDER → như cũ", () => {
    expect(releasePlanView(null)).toMatchObject({
      title: ORDER_RELEASE_LABELS.title,
      blocked: null,
    });
    expect(releasePlanView(planOf({ kind: "ORDER" }))).toMatchObject({
      title: ORDER_RELEASE_LABELS.title,
      hideBatchField: false,
    });
  });

  it("BATCH → 'Xuất kho đợt n', vẫn chọn đợt", () => {
    expect(releasePlanView(planOf({ kind: "BATCH", batchSeq: 2 }))).toMatchObject({
      title: "Xuất kho đợt 2",
      hideBatchField: false,
    });
  });

  it("REDELIVERY → khoá kho hàng hoàn về, ẩn ô đợt, gửi đợt của ca", () => {
    const view = releasePlanView(
      planOf({
        kind: "REDELIVERY",
        deliveryBatchId: "b-2",
        receiptNumbers: ["RR-1"],
        warehouseId: "w-2",
      }),
    );
    expect(view).toMatchObject({
      title: "Xuất kho hàng giao lại, chuyến riêng (phiếu RR-1)",
      lockedWarehouseId: "w-2",
      hideBatchField: true,
      batchId: "b-2",
    });
  });

  it("REDELIVERY_WITH_NEXT_BATCH → không khoá kho, ẩn ô đợt, tiêu đề nêu mọi phiếu", () => {
    const view = releasePlanView(
      planOf({
        kind: "REDELIVERY_WITH_NEXT_BATCH",
        batchSeq: 3,
        deliveryBatchId: "b-3",
        receiptNumbers: ["RR-1", "RR-2"],
        warehouseId: "w-1",
      }),
    );
    expect(view.title).toMatch(/đợt 3 cùng hàng giao lại \(phiếu RR-1, RR-2\)/);
    expect(view).toMatchObject({
      lockedWarehouseId: null,
      suggestedWarehouseId: "w-1",
      batchId: "b-3",
    });
  });

  it("blockedBy → câu khoá nút theo mã; mã lạ → câu chung", () => {
    expect(
      releasePlanView(planOf({ kind: "BATCH", blockedBy: "DELIVERY_FAILURE_DECISION_PENDING" }))
        .blocked,
    ).toBe(ORDER_RELEASE_PLAN_LABELS.blockedBy.DELIVERY_FAILURE_DECISION_PENDING);
    expect(releasePlanView(planOf({ kind: "BATCH", blockedBy: "SOMETHING_NEW" })).blocked).toBe(
      ORDER_RELEASE_PLAN_LABELS.blockedFallback,
    );
  });
});
