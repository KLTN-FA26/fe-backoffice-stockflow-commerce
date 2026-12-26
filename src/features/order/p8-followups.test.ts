/**
 * Phần 8 trên trang đơn: các trường P7c của thẻ giao thiếu, lệnh xuất kho giao bù (`plan.kind = MAKE_UP`), lỗi
 * SHORTFALL_MAKE_UP_*, và nhãn trạng thái hoàn tiền cũ (Phần 9).
 */
import { describe, expect, it } from "vitest";

import { ORDER_ERROR_MESSAGES, ORDER_RELEASE_PLAN_LABELS } from "@/constants";
import { ApiError } from "@/lib/api/error";

import { STATUS_OPTIONS } from "./components/order-list/constants";
import { orderActionErrorView } from "./errors";
import { releaseErrorView } from "./release-errors";
import { releasePlanView } from "./release-plan";
import { releaseWarningsSchema } from "./release-schemas";
import { makeUpProgressText } from "./shortfall-card-lifecycle";
import { shortfallCardSchema } from "./shortfall-card-schemas";

const planOf = (plan: Record<string, unknown>) => releaseWarningsSchema.parse({ plan }).plan;
const error = (code: string) => new ApiError(409, code, "");

describe("thẻ giao thiếu — trường P7c", () => {
  const RAW = {
    cardId: "c-1",
    orderId: "o-1",
    orderNumber: "SO-1",
    shipmentId: "s-1",
    status: "EXECUTED",
    missingCartons: 3,
    aboveThreshold: true,
    choice: "MAKE_UP_WITH_NEXT_BATCH",
  };

  it("BE without the P7c fields reads them as absent / false", () => {
    const card = shortfallCardSchema.parse(RAW);
    expect(card.makeUpSwitchedToSeparate).toBe(false);
    expect(card.makeUpTravelsWithBatchSeq).toBeNull();
  });

  it("a make-up waits for its batch, then is released and waits for handover; a shipment ends it", () => {
    const waiting = shortfallCardSchema.parse({ ...RAW, makeUpTravelsWithBatchSeq: 3 });
    expect(makeUpProgressText(waiting, null)).toMatch(/cùng đợt 3/);
    const alone = shortfallCardSchema.parse({ ...RAW, makeUpSwitchedToSeparate: true });
    expect(makeUpProgressText(alone, null)).toMatch(/chuyến riêng/);
    const released = shortfallCardSchema.parse({
      ...RAW,
      makeUpReleasedAt: "2026-12-13T02:00:00Z",
    });
    expect(makeUpProgressText(released, "13/12/2026 09:00")).toMatch(
      /đã xuất kho giao bù lúc 13\/12\/2026 09:00/,
    );
    const shipped = shortfallCardSchema.parse({ ...RAW, makeUpShipmentId: "s-9" });
    expect(makeUpProgressText(shipped, null)).toBeNull();
  });
});

describe("lệnh xuất kho giao bù (P7c, plan.kind = MAKE_UP)", () => {
  it("locks the make-up's warehouse, hides the batch and sends the card's batch", () => {
    const view = releasePlanView(
      planOf({
        kind: "MAKE_UP",
        batchSeq: 2,
        deliveryBatchId: "b-2",
        warehouseId: "w-1",
        makeUpCardIds: ["c-1"],
      }),
    );
    expect(view).toMatchObject({
      title: "Xuất kho giao bù của đợt 2 (thẻ giao thiếu), chuyến riêng",
      lockedWarehouseId: "w-1",
      lockedHint: ORDER_RELEASE_PLAN_LABELS.makeUpWarehouseHint,
      hideBatchField: true,
      batchId: "b-2",
    });
  });

  it("a batch released with make-ups says so; a make-up in flight blocks the next release", () => {
    expect(
      releasePlanView(planOf({ kind: "BATCH", batchSeq: 3, makeUpCardIds: ["c-1", "c-2"] })).title,
    ).toBe("Xuất kho đợt 3, kèm giao bù của 2 thẻ giao thiếu");
    expect(
      releasePlanView(
        planOf({ kind: "BATCH", batchSeq: 3, blockedBy: "SHORTFALL_MAKE_UP_IN_FLIGHT" }),
      ).blocked,
    ).toBe(ORDER_RELEASE_PLAN_LABELS.blockedBy.SHORTFALL_MAKE_UP_IN_FLIGHT);
  });

  it("maps the make-up errors: wrong warehouse, in flight, on its way", () => {
    expect(releaseErrorView(error("CONFLICT"), { planKind: "MAKE_UP" }).detail).toBe(
      ORDER_RELEASE_PLAN_LABELS.makeUpWarehouseHint,
    );
    expect(releaseErrorView(error("SHORTFALL_MAKE_UP_IN_FLIGHT")).detail).toBe(
      ORDER_ERROR_MESSAGES.SHORTFALL_MAKE_UP_IN_FLIGHT,
    );
    expect(
      orderActionErrorView(error("SHORTFALL_MAKE_UP_ON_ITS_WAY"), "remainderClosure").detail,
    ).toBe(ORDER_ERROR_MESSAGES.SHORTFALL_MAKE_UP_ON_ITS_WAY);
  });
});

describe("Phần 9 — trạng thái hoàn tiền của đơn chỉ còn ở dữ liệu cũ (BR-39, TT-8)", () => {
  it("the status filter still finds old rows but labels Refunded / Partially Refunded as old data", () => {
    const label = (value: string) => STATUS_OPTIONS.find((option) => option.value === value)?.label;
    expect(label("Refunded")).toMatch(/\(dữ liệu cũ\)$/);
    expect(label("Partially Refunded")).toMatch(/\(dữ liệu cũ\)$/);
    expect(label("Delivered")).not.toMatch(/dữ liệu cũ/);
  });
});
