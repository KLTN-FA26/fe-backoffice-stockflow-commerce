import { describe, expect, it } from "vitest";

import { REDELIVERY_LABELS } from "@/constants";

import {
  REDELIVERY_FORM_DEFAULTS,
  isCustomerCause,
  redeliveryFeeLock,
  redeliveryFeeSuggestionSchema,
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

  it("giao kèm đợt sau: gửi travelsWithBatchId = nextBatch.id; gợi ý đã xem đi kèm", () => {
    expect(
      redeliverySchema(WITH_CLAUSE).parse(
        filled({ mode: "WITH_NEXT_BATCH", feeSuggestionId: "s-1" }),
      ),
    ).toMatchObject({ mode: "WITH_NEXT_BATCH", travelsWithBatchId: "b-3", feeSuggestionId: "s-1" });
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

describe("redeliveryFeeSuggestionSchema (§3.4)", () => {
  const suggestion = {
    suggestionId: "s-1",
    caseId: "c-1",
    mode: "WITH_NEXT_BATCH",
    travelsWithBatchId: "b-3",
    travelsWithBatchSeq: 3,
    amount: 1200000,
    currency: "VND",
    source: "VEHICLE_RENTAL_ESTIMATE",
    withReturnedGoods: {
      cartons: 30,
      volumeM3: 2.4,
      weightKg: 180,
      options: [{ vehicles: 1, name: "Xe 1,5 tấn", rentalPrice: 1800000, currency: "VND" }],
    },
    nextBatchAlone: { cartons: 20, volumeM3: 1.6, weightKg: 120 },
    missing: [{ sku: "SKU-9", reason: "NO_CARTON_SIZE" }],
    computedAt: "2026-12-01T03:00:00Z",
    computedByName: "Nguyễn Sale",
  };

  it("parse đủ; options vắng → rỗng", () => {
    const parsed = redeliveryFeeSuggestionSchema.parse(suggestion);
    expect(parsed.amount).toBe(1200000);
    expect(parsed.nextBatchAlone?.options).toEqual([]);
    expect(parsed.missing[0]?.reason).toBe("NO_CARTON_SIZE");
  });

  it("không tính được giá: amount null + lý do; lý do / nguồn lạ không làm hỏng", () => {
    const parsed = redeliveryFeeSuggestionSchema.parse({
      ...suggestion,
      amount: undefined,
      source: "AHAMOVE_QUOTE",
      notPricedBecause: "RAINING",
      withReturnedGoods: undefined,
    });
    expect(parsed.amount).toBeNull();
    expect(parsed.source).toBe("AHAMOVE_QUOTE");
    expect(parsed.notPricedBecause).toBe("UNKNOWN");
    expect(parsed.withReturnedGoods).toBeNull();
  });
});
