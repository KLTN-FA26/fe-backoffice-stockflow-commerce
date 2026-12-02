import { describe, expect, it } from "vitest";

import { REDELIVERY_LABELS } from "@/constants";

import {
  REDELIVERY_FORM_DEFAULTS,
  isCustomerCause,
  redeliveryFeeLock,
  redeliverySchema,
} from "./redelivery-schemas";

const WITH_CLAUSE = { nextBatchId: "b-3", contractHasClause: true };
const filled = (overrides: Partial<ReturnType<typeof REDELIVERY_FORM_DEFAULTS>> = {}) => ({
  ...REDELIVERY_FORM_DEFAULTS("OWN_TRIP", "CUSTOMER_ABSENT"),
  fee: "500000",
  note: "Khách hẹn nhận tuần sau",
  ...overrides,
});

describe("isCustomerCause / redeliveryFeeLock — phí > 0 chỉ khi lỗi của khách VÀ HĐ có điều khoản (D58)", () => {
  it("ba lý do của khách", () => {
    expect(["CUSTOMER_ABSENT", "REFUSED", "WRONG_ADDRESS"].every(isCustomerCause)).toBe(true);
    expect(["DAMAGED", "LOST", "OTHER"].some(isCustomerCause)).toBe(false);
  });

  it("khoá theo nguyên nhân trước, rồi theo hợp đồng; chưa chọn nguyên nhân thì chỉ xét hợp đồng", () => {
    expect(redeliveryFeeLock("OTHER", true)).toBe(REDELIVERY_LABELS.fee.lockedNotCustomer);
    expect(redeliveryFeeLock("REFUSED", false)).toBe(REDELIVERY_LABELS.fee.lockedNoClause);
    expect(redeliveryFeeLock("REFUSED", true)).toBeNull();
    expect(redeliveryFeeLock("", true)).toBeNull();
  });
});

describe("redeliverySchema — hộp thoại giao lại (§2.C)", () => {
  it("giao riêng: KHÔNG gửi travelsWithBatchId; phí số nguyên", () => {
    expect(redeliverySchema(WITH_CLAUSE).parse(filled())).toEqual({
      mode: "OWN_TRIP",
      cause: "CUSTOMER_ABSENT",
      redeliveryFee: 500000,
      note: "Khách hẹn nhận tuần sau",
    });
  });

  it("giao kèm đợt sau: gửi travelsWithBatchId = nextBatch.id; không còn feeSuggestionId (bỏ gợi ý phí 02/12/2026)", () => {
    const parsed = redeliverySchema(WITH_CLAUSE).parse(filled({ mode: "WITH_NEXT_BATCH" }));
    expect(parsed).toMatchObject({ mode: "WITH_NEXT_BATCH", travelsWithBatchId: "b-3" });
    expect(parsed).not.toHaveProperty("feeSuggestionId");
  });

  it("giao kèm đợt sau mà không còn đợt đi kèm → lỗi ô cách giao", () => {
    const result = redeliverySchema({ ...WITH_CLAUSE, nextBatchId: null }).safeParse(
      filled({ mode: "WITH_NEXT_BATCH" }),
    );
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.path).toEqual(["mode"]);
  });

  it("phí bắt buộc, không mặc định: trống → lỗi; 0 được", () => {
    expect(redeliverySchema(WITH_CLAUSE).safeParse(filled({ fee: "" })).success).toBe(false);
    expect(redeliverySchema(WITH_CLAUSE).parse(filled({ fee: "0" })).redeliveryFee).toBe(0);
  });

  it("phí tối đa 15 chữ số", () => {
    expect(redeliverySchema(WITH_CLAUSE).safeParse(filled({ fee: "1".repeat(16) })).success).toBe(
      false,
    );
  });

  it("nguyên nhân không của khách / HĐ không có điều khoản mà phí > 0 → lỗi ô phí", () => {
    const other = redeliverySchema(WITH_CLAUSE).safeParse(filled({ cause: "OTHER" }));
    expect(other.error?.issues[0]).toMatchObject({
      path: ["fee"],
      message: REDELIVERY_LABELS.fee.lockedNotCustomer,
    });
    const noClause = redeliverySchema({ ...WITH_CLAUSE, contractHasClause: false }).safeParse(
      filled(),
    );
    expect(noClause.error?.issues[0]?.message).toBe(REDELIVERY_LABELS.fee.lockedNoClause);
    expect(
      redeliverySchema(WITH_CLAUSE).parse(filled({ cause: "OTHER", fee: "0" })).redeliveryFee,
    ).toBe(0);
  });

  it("chưa chọn nguyên nhân / ghi chú trống → lỗi đúng ô", () => {
    const result = redeliverySchema(WITH_CLAUSE).safeParse(filled({ cause: "", note: "" }));
    expect(result.error?.issues.map((issue) => issue.path[0]).sort()).toEqual(["cause", "note"]);
  });
});
