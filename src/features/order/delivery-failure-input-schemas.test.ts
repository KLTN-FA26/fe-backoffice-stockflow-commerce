import { describe, expect, it } from "vitest";

import { ApiError } from "@/lib/api/error";
import { addDays, todayIso } from "@/lib/date-range";

import { isStaleFeeRefund } from "./delivery-failure-errors";
import {
  buildFeeRefundSchema,
  LOST_CLOSURE_DEFAULTS,
  lostClosureInputSchema,
} from "./delivery-failure-input-schemas";

describe("lostClosureInputSchema (Q-12, F-5 + PR-0 ORDER_SHIPMENT_LOSS_EVIDENCE_REQUIRED)", () => {
  it("ghi chú bắt buộc, tối đa 1000", () => {
    expect(
      lostClosureInputSchema.safeParse({ ...LOST_CLOSURE_DEFAULTS, evidenceUploadId: "u-1" })
        .success,
    ).toBe(false);
    expect(
      lostClosureInputSchema.safeParse({ note: "x".repeat(1001), evidenceUploadId: "u-1" }).success,
    ).toBe(false);
  });

  it("thiếu tệp xác nhận của hãng → không gửi được", () => {
    const result = lostClosureInputSchema.safeParse({
      note: "GHN xác nhận mất",
      evidenceUploadId: "",
    });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.path).toEqual(["evidenceUploadId"]);
  });

  it("đủ → trim ghi chú", () => {
    expect(
      lostClosureInputSchema.parse({ note: "  GHN xác nhận mất ", evidenceUploadId: "u-1" }),
    ).toEqual({ note: "GHN xác nhận mất", evidenceUploadId: "u-1" });
  });
});

describe("buildFeeRefundSchema (ghi phí giao lại đã hoàn)", () => {
  const TRIP = addDays(todayIso(), -3);
  const good = { refundedOn: todayIso(), reference: " FT2601 ", note: " " };
  const issueOf = (input: Record<string, string>, trip: string | null = TRIP) =>
    buildFeeRefundSchema(trip).safeParse({ ...good, ...input }).error?.issues[0]?.path;

  it("hôm nay hoặc trước đó, không trước ngày của chuyến đã thu phí", () => {
    expect(issueOf({ refundedOn: "" })).toEqual(["refundedOn"]);
    expect(issueOf({ refundedOn: addDays(todayIso(), 1) })).toEqual(["refundedOn"]);
    expect(issueOf({ refundedOn: addDays(TRIP, -1) })).toEqual(["refundedOn"]);
    expect(issueOf({ refundedOn: TRIP })).toBeUndefined();
    // The goods never went out again: there is no trip to compare with
    expect(issueOf({ refundedOn: addDays(TRIP, -1) }, null)).toBeUndefined();
  });

  it("mã chuyển khoản bắt buộc; ghi chú trống thì không gửi", () => {
    expect(issueOf({ reference: "  " })).toEqual(["reference"]);
    expect(buildFeeRefundSchema(TRIP).parse(good)).toEqual({
      refundedOn: todayIso(),
      reference: "FT2601",
      note: undefined,
    });
  });
});

describe("isStaleFeeRefund", () => {
  it("số tiền bị từ chối = có người vừa ghi xong → tải lại; lỗi ô khác thì sửa tại chỗ", () => {
    const refused = (field: string) =>
      new ApiError(400, "VALIDATION_FAILED", "x", { [field]: "x" });
    expect(isStaleFeeRefund(refused("amount"))).toBe(true);
    expect(isStaleFeeRefund(refused("reference"))).toBe(false);
  });
});
