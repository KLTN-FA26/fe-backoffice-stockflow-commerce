import { describe, expect, it } from "vitest";

import { LOST_CLOSURE_DEFAULTS, lostClosureInputSchema } from "./delivery-failure-input-schemas";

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
