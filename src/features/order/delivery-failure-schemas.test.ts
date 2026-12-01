import { describe, expect, it } from "vitest";

import { deliveryFailureCaseSchema } from "./delivery-failure-schemas";

/** Fixture theo BE `DeliveryFailureCaseResponse` (Jackson non_null: field null bị bỏ). */
const beCase = {
  caseId: "c0000000-0000-4000-8000-000000000001",
  orderId: "o0000000-0000-4000-8000-000000000001",
  orderNumber: "SO-20261108-000007",
  customerId: "u0000000-0000-4000-8000-000000000001",
  orderStatus: "ON_HOLD",
  shipmentId: "s0000000-0000-4000-8000-000000000001",
  receiptId: "r0000000-0000-4000-8000-000000000001",
  receiptNumber: "RR-20261110-0001",
  warehouseId: "w0000000-0000-4000-8000-000000000001",
  failureReason: "REFUSED",
  status: "OPEN",
  openedAt: "2026-11-10T03:00:00Z",
  carrierClaim: false,
  readyForRelease: false,
  lines: [{ orderLineId: "l1", units: 24, heldUnits: 0 }],
  cartons: [{ lpn: "LPN-1", sku: "SKU-1", quantity: 24 }],
  version: 0,
};

describe("deliveryFailureCaseSchema (contract BE DeliveryFailureCaseResponse)", () => {
  it("parse hồ sơ BE, field vắng → null", () => {
    const parsed = deliveryFailureCaseSchema.parse(beCase);
    expect(parsed.status).toBe("OPEN");
    expect(parsed.decisionNote).toBeNull();
    expect(parsed.failedTripFee).toBeNull();
    expect(parsed.cartons[0]?.lotNumber).toBeUndefined();
  });

  it("trạng thái / lý do lạ → UNKNOWN, không làm hỏng trang", () => {
    const parsed = deliveryFailureCaseSchema.parse({
      ...beCase,
      status: "ESCALATED",
      failureReason: "STORM",
    });
    expect(parsed.status).toBe("UNKNOWN");
    expect(parsed.failureReason).toBe("UNKNOWN");
  });

  it("F-4 closure: đã biết giữ nguyên; vắng (BE cũ) / lạ → null, không làm hỏng trang", () => {
    expect(
      deliveryFailureCaseSchema.parse({
        ...beCase,
        status: "CANCELLED",
        closure: "RECORDED_ON_RETURN",
      }).closure,
    ).toBe("RECORDED_ON_RETURN");
    expect(deliveryFailureCaseSchema.parse(beCase).closure).toBeNull();
    expect(deliveryFailureCaseSchema.parse({ ...beCase, closure: "BY_ROBOT" }).closure).toBeNull();
  });
});

describe("deliveryFailureCaseSchema — trường D58 (§3.3)", () => {
  it("BE cũ vắng trường mới → mặc định an toàn: không chờ, không quá hạn, có điều khoản, không lựa chọn, nợ hoàn 0", () => {
    const parsed = deliveryFailureCaseSchema.parse(beCase);
    expect(parsed.awaitingReceipt).toBe(false);
    expect(parsed.awaitingDecision).toBe(false);
    expect(parsed.overdue).toBe(false);
    expect(parsed.contractHasFailedDeliveryClause).toBe(true);
    expect(parsed.decisionOptions).toEqual([]);
    expect(parsed.nextBatch).toBeNull();
    expect(parsed.redeliveryFeeState).toBeNull();
    expect(parsed.redeliveryFeeRefundOwed).toBe(0);
    expect(parsed.noticeAllowed).toBe(false);
  });

  it("parse ca đã quyết giao kèm đợt sau đủ trường", () => {
    const parsed = deliveryFailureCaseSchema.parse({
      ...beCase,
      status: "REDELIVERY",
      awaitingDecision: false,
      goodsBackAt: "2026-11-11T02:00:00Z",
      replyDays: 7,
      decisionDueAt: "2026-11-18T17:00:00Z",
      decidedCause: "CUSTOMER_ABSENT",
      redeliveryMode: "WITH_NEXT_BATCH",
      travelsWithBatchId: "b-3",
      travelsWithBatchSeq: 3,
      redeliveryFeeNet: 500000,
      redeliveryFeeTaxRate: 8,
      redeliveryFeeTax: 40000,
      redeliveryFeeTotal: 540000,
      decisionOptions: ["TERMINATE", "WITHDRAW"],
      terminationFeeBearer: "COMPANY",
      redeliveryFeeState: "PENDING",
    });
    expect(parsed.redeliveryMode).toBe("WITH_NEXT_BATCH");
    expect(parsed.travelsWithBatchSeq).toBe(3);
    expect(parsed.redeliveryFeeTotal).toBe(540000);
    expect(parsed.decisionOptions).toEqual(["TERMINATE", "WITHDRAW"]);
    expect(parsed.decidedCause).toBe("CUSTOMER_ABSENT");
    expect(parsed.terminationFeeBearer).toBe("COMPANY");
  });

  it("đọc dễ dãi: lựa chọn / cách giao / trạng thái phí / nguyên nhân lạ không làm hỏng trang", () => {
    const parsed = deliveryFailureCaseSchema.parse({
      ...beCase,
      decisionOptions: ["OWN_TRIP", "TELEPORT"],
      redeliveryMode: "DRONE",
      redeliveryFeeState: "REFUNDED",
      decidedCause: "STORM",
      terminationBasis: "COURT",
      nextBatch: { seq: "x" },
    });
    expect(parsed.decisionOptions).toEqual(["OWN_TRIP"]);
    expect(parsed.redeliveryMode).toBeNull();
    expect(parsed.redeliveryFeeState).toBe("UNKNOWN");
    expect(parsed.decidedCause).toBe("UNKNOWN");
    expect(parsed.terminationBasis).toBeNull();
    expect(parsed.nextBatch).toBeNull();
  });
});
