/**
 * Ca giao thất bại P7 — vòng đời §5.7, gating theo `allowedDecisions` + quyền, schema "Ghi quyết định" theo ca
 * (docs 17 §4.15 bước 64–66), DTO (ô P7, ca cũ).
 */
import { describe, expect, it } from "vitest";

import { DELIVERY_FAILURE_CASE_STATUSES, ORDER_PERMISSIONS } from "@/constants";

import { deliveryFailureCaseSchema } from "./delivery-failure-schemas";
import { failureDecisionEntrySchema } from "./failure-case-schemas";
import {
  FAILURE_DECISION_DEFAULTS,
  failureDecisionSchema,
  withdrawDecisionSchema,
} from "./failure-case-input-schemas";
import {
  FAILURE_CASE_TRANSITIONS,
  allowedFailureCaseActions,
  decisionsFor,
} from "./failure-case-lifecycle";

import type { PermissionCode } from "@/lib/auth";
import type { FailureDecisionContext } from "./failure-case-input-schemas";
import type { FailureDecisionEntry } from "./failure-case-schemas";

const checker = (codes: readonly PermissionCode[]) => (code: PermissionCode) =>
  codes.includes(code);
const SALES = checker([ORDER_PERMISSIONS.read, ORDER_PERMISSIONS.hold]);
const WAREHOUSE_MANAGER = checker([ORDER_PERMISSIONS.read, ORDER_PERMISSIONS.release]);
const COORDINATOR = checker([ORDER_PERMISSIONS.read, ORDER_PERMISSIONS.cancel]);

const ALL = [
  "REDELIVER_SEPARATE",
  "REDELIVER_WITH_NEXT_BATCH",
  "REDELIVER_NEW_ADDRESS",
  "HOLD_FOR_CUSTOMER",
  "TERMINATE",
] as const;

const CASE: FailureDecisionContext = {
  status: "OPEN",
  legacy: false,
  allowedDecisions: [...ALL],
  goodsBack: true,
  nextBatches: [{ deliveryBatchId: "b-3", seq: 3, warehouseId: "w-1" }],
  addressAmendments: [{ amendmentId: "am-1", address: "12 Lê Lợi, Q1", effectiveAt: null }],
  overdue: false,
  contractHasFailedDeliveryClause: true,
};

describe("FAILURE_CASE_TRANSITIONS (docs 17 §5.7)", () => {
  it("đủ mọi trạng thái của BE + UNKNOWN", () => {
    expect(Object.keys(FAILURE_CASE_TRANSITIONS).sort()).toEqual(
      [...DELIVERY_FAILURE_CASE_STATUSES, "UNKNOWN"].sort(),
    );
  });
  it("Open → Redelivery / Awaiting Customer / Cancelled; Awaiting Customer → Redelivery / Cancelled", () => {
    expect(FAILURE_CASE_TRANSITIONS.OPEN).toEqual(["REDELIVERY", "AWAITING_CUSTOMER", "CANCELLED"]);
    expect(FAILURE_CASE_TRANSITIONS.AWAITING_CUSTOMER).toEqual(["REDELIVERY", "CANCELLED"]);
    expect(FAILURE_CASE_TRANSITIONS.REDELIVERY).toEqual(["REDELIVERED", "OPEN", "CANCELLED"]);
  });
  it("Redelivered / Cancelled / UNKNOWN là cuối — không thao tác", () => {
    expect(FAILURE_CASE_TRANSITIONS.REDELIVERED).toEqual([]);
    expect(FAILURE_CASE_TRANSITIONS.CANCELLED).toEqual([]);
    expect(FAILURE_CASE_TRANSITIONS.UNKNOWN).toEqual([]);
  });
});

describe("decisionsFor — lọc theo nhóm lỗi + hàng hoàn + đợt sau (bước 64)", () => {
  it("do khách, hàng đã về → cả năm quyết định", () => {
    expect(decisionsFor(CASE, "CUSTOMER")).toEqual([...ALL]);
  });
  it("do bên bán → chỉ giao lại 1 / 2 / 3 (giữ hàng, chấm dứt chỉ do khách)", () => {
    expect(decisionsFor(CASE, "SELLER")).toEqual([
      "REDELIVER_SEPARATE",
      "REDELIVER_WITH_NEXT_BATCH",
      "REDELIVER_NEW_ADDRESS",
    ]);
  });
  it("hàng chưa nhập kho → chỉ chấm dứt (do khách); do bên bán → không gì", () => {
    expect(decisionsFor({ ...CASE, goodsBack: false }, "CUSTOMER")).toEqual(["TERMINATE"]);
    expect(decisionsFor({ ...CASE, goodsBack: false }, "SELLER")).toEqual([]);
  });
  it("đợt cuối (không còn đợt sau) → không có giao kèm đợt sau", () => {
    expect(decisionsFor({ ...CASE, nextBatches: [] }, "CUSTOMER")).not.toContain(
      "REDELIVER_WITH_NEXT_BATCH",
    );
  });
  it("chỉ những gì BE cho; Redelivery chỉ còn chấm dứt (không giao lại / giữ hàng lần nữa)", () => {
    expect(decisionsFor({ ...CASE, allowedDecisions: ["TERMINATE"] }, "CUSTOMER")).toEqual([
      "TERMINATE",
    ]);
    expect(decisionsFor({ ...CASE, status: "REDELIVERY" }, "CUSTOMER")).toEqual(["TERMINATE"]);
    expect(decisionsFor({ ...CASE, status: "CANCELLED" }, "CUSTOMER")).toEqual([]);
  });
});

describe("allowedFailureCaseActions — quyền + ca cũ chỉ đọc", () => {
  const gated = { ...CASE, decisions: [] as FailureDecisionEntry[], releasedAt: null };
  it("Sale (sales-order-holds:UPDATE) → Ghi quyết định", () => {
    expect(allowedFailureCaseActions(gated, SALES)).toEqual(["decide"]);
  });
  it("Quản lý kho / Điều phối (không có quyền quyết) → không nút", () => {
    expect(allowedFailureCaseActions(gated, WAREHOUSE_MANAGER)).toEqual([]);
    expect(allowedFailureCaseActions(gated, COORDINATOR)).toEqual([]);
  });
  it("ca cũ D58 (legacy) → không nút nào", () => {
    expect(allowedFailureCaseActions({ ...gated, legacy: true }, SALES)).toEqual([]);
  });
  it("đang giao lại theo quyết định chưa rút, chưa release → Rút; đã release → không", () => {
    const entry = failureDecisionEntrySchema.parse({
      decisionId: "d-1",
      seq: 1,
      decision: "REDELIVER_SEPARATE",
      decidedAt: "2026-12-11T03:00:00Z",
    });
    const redelivering = {
      ...gated,
      status: "REDELIVERY" as const,
      allowedDecisions: ["TERMINATE" as const],
      decisions: [entry],
    };
    expect(allowedFailureCaseActions(redelivering, SALES)).toEqual(["decide", "withdraw"]);
    expect(
      allowedFailureCaseActions({ ...redelivering, releasedAt: "2026-12-12T03:00:00Z" }, SALES),
    ).toEqual(["decide"]);
  });
});

const valid = {
  ...FAILURE_DECISION_DEFAULTS,
  faultGroup: "CUSTOMER" as const,
  basisNote: "  Gọi khách 9h, khách vắng dù đã hẹn  ",
};

describe("failureDecisionSchema — theo allowedDecisions của ca (bước 64–66)", () => {
  it("giao lại riêng: phí bắt buộc, body không có ô của quyết định khác", () => {
    const schema = failureDecisionSchema(CASE);
    expect(schema.safeParse({ ...valid, decision: "REDELIVER_SEPARATE" }).success).toBe(false);
    expect(
      schema.parse({ ...valid, decision: "REDELIVER_SEPARATE", redeliveryFee: "500000" }),
    ).toEqual({
      faultGroup: "CUSTOMER",
      basisNote: "Gọi khách 9h, khách vắng dù đã hẹn",
      decision: "REDELIVER_SEPARATE",
      redeliveryFee: 500000,
    });
  });
  it("thiếu nhóm lỗi / ghi chú căn cứ → lỗi đúng ô (GT-1)", () => {
    const result = failureDecisionSchema(CASE).safeParse({
      ...FAILURE_DECISION_DEFAULTS,
      decision: "TERMINATE",
    });
    const paths = result.error?.issues.map((issue) => issue.path[0]);
    expect(paths).toEqual(expect.arrayContaining(["faultGroup", "basisNote"]));
  });
  it("quyết định BE không cho → từ chối", () => {
    const schema = failureDecisionSchema({ ...CASE, allowedDecisions: ["TERMINATE"] });
    const result = schema.safeParse({ ...valid, decision: "HOLD_FOR_CUSTOMER" });
    expect(result.error?.issues[0]?.path).toEqual(["decision"]);
  });
  it("do bên bán: không giữ hàng / chấm dứt; phí > 0 bị từ chối (phí = 0)", () => {
    const schema = failureDecisionSchema(CASE);
    const seller = { ...valid, faultGroup: "SELLER" as const };
    expect(schema.safeParse({ ...seller, decision: "HOLD_FOR_CUSTOMER" }).success).toBe(false);
    const fee = schema.safeParse({ ...seller, decision: "REDELIVER_SEPARATE", redeliveryFee: "1" });
    expect(fee.error?.issues[0]?.path).toEqual(["redeliveryFee"]);
    expect(
      schema.safeParse({ ...seller, decision: "REDELIVER_SEPARATE", redeliveryFee: "0" }).success,
    ).toBe(true);
  });
  it("hợp đồng không có điều khoản giao thất bại → phí phải 0 (14 BR-37)", () => {
    const schema = failureDecisionSchema({ ...CASE, contractHasFailedDeliveryClause: false });
    expect(
      schema.safeParse({ ...valid, decision: "REDELIVER_SEPARATE", redeliveryFee: "200000" })
        .success,
    ).toBe(false);
  });
  it("giao kèm đợt sau: phải chọn đợt BE cho (BR-42); gửi travelsWithBatchId", () => {
    const schema = failureDecisionSchema(CASE);
    const base = { ...valid, decision: "REDELIVER_WITH_NEXT_BATCH" as const, redeliveryFee: "0" };
    expect(schema.safeParse({ ...base, travelsWithBatchId: "b-9" }).success).toBe(false);
    expect(schema.parse({ ...base, travelsWithBatchId: "b-3" })).toMatchObject({
      travelsWithBatchId: "b-3",
    });
  });
  it("địa chỉ mới: phải chọn phụ lục đã có hiệu lực", () => {
    const schema = failureDecisionSchema(CASE);
    const base = { ...valid, decision: "REDELIVER_NEW_ADDRESS" as const, redeliveryFee: "0" };
    expect(schema.safeParse(base).success).toBe(false);
    expect(schema.parse({ ...base, addressAmendmentId: "am-1" })).toMatchObject({
      addressAmendmentId: "am-1",
    });
  });
  it("chấm dứt: NOTICE chỉ khi đã quá hạn (bước 66); phí huỷ > 0 cần bên chịu phí (D50)", () => {
    const base = {
      ...valid,
      decision: "TERMINATE" as const,
      terminationBasis: "NOTICE" as const,
      cancellationFee: "0",
    };
    const early = failureDecisionSchema(CASE).safeParse(base);
    expect(early.error?.issues[0]?.path).toEqual(["terminationBasis"]);
    const late = failureDecisionSchema({ ...CASE, overdue: true });
    expect(late.parse(base)).toEqual({
      faultGroup: "CUSTOMER",
      basisNote: "Gọi khách 9h, khách vắng dù đã hẹn",
      decision: "TERMINATE",
      terminationBasis: "NOTICE",
      cancellationFee: 0,
    });
    const withFee = late.safeParse({ ...base, cancellationFee: "300000" });
    expect(withFee.error?.issues[0]?.path).toEqual(["cancellationFeeBearer"]);
    expect(
      late.parse({ ...base, cancellationFee: "300000", cancellationFeeBearer: "CUSTOMER" }),
    ).toMatchObject({ cancellationFee: 300000, cancellationFeeBearer: "CUSTOMER" });
  });
  it("rút quyết định: lý do bắt buộc", () => {
    expect(withdrawDecisionSchema.safeParse({ reason: "  " }).success).toBe(false);
    expect(withdrawDecisionSchema.parse({ reason: " Khách đổi ý " })).toEqual({
      reason: "Khách đổi ý",
    });
  });
});

describe("deliveryFailureCaseSchema — ô P7", () => {
  const base = {
    caseId: "c-1",
    orderId: "o-1",
    orderNumber: "SO-1",
    shipmentId: "s-1",
    failureReason: "CUSTOMER_ABSENT",
    status: "AWAITING_CUSTOMER",
  };
  it("ca P7: allowedDecisions lạ bị bỏ, lịch sử sắp theo seq, mặc định rỗng", () => {
    const parsed = deliveryFailureCaseSchema.parse({
      ...base,
      legacy: false,
      allowedDecisions: ["TERMINATE", "TELEPORT"],
      decisions: [
        {
          decisionId: "d-2",
          seq: 2,
          decision: "HOLD_FOR_CUSTOMER",
          decidedAt: "2026-12-12T03:00:00Z",
        },
        { decisionId: "d-1", seq: 1, decision: "NEW_THING", decidedAt: "2026-12-11T03:00:00Z" },
      ],
    });
    expect(parsed.status).toBe("AWAITING_CUSTOMER");
    expect(parsed.allowedDecisions).toEqual(["TERMINATE"]);
    expect(parsed.decisions.map((entry) => [entry.seq, entry.decision])).toEqual([
      [1, "UNKNOWN"],
      [2, "HOLD_FOR_CUSTOMER"],
    ]);
    expect(parsed.nextBatches).toEqual([]);
    expect(parsed.goodsBack).toBe(false);
  });
  it("vắng `legacy` (BE cũ) → coi là ca cũ, chỉ đọc", () => {
    expect(
      deliveryFailureCaseSchema.parse({ ...base, openedAt: "2026-12-01T00:00:00Z" }).legacy,
    ).toBe(true);
  });
});
