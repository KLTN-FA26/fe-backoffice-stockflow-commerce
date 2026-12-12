/** Điều khoản giao thiếu / giao thất bại của hợp đồng (P7 §D; 14 BR-37, BR-50; GT-18, GT-19, GT-27). */
import { describe, expect, it } from "vitest";
import { z } from "zod";

import { contractTermsFormShape } from "./sales-contract-esign-schemas";
import {
  shortfallTermsBody,
  shortfallTermsForm,
  shortfallTermsNonstandard,
} from "./sales-contract-shortfall-terms";

const days = z.object({ shortfallChoiceDays: contractTermsFormShape.shortfallChoiceDays });
const STANDARD = {
  penaltyPercent: 8,
  quantityTolerancePercent: 5,
  warrantyMonths: 6,
  shortfallChoiceDays: 7,
  failedDeliveryFeeClause: true,
};

describe("ô Hạn chọn hướng giao thiếu (ngày) — 1 đến 30, trống = chuẩn", () => {
  it.each(["", "1", "7", "30"])("%j hợp lệ", (value) => {
    expect(days.safeParse({ shortfallChoiceDays: value }).success).toBe(true);
  });
  it.each(["0", "31", "2.5", "abc", "-3"])("%j không hợp lệ", (value) => {
    expect(days.safeParse({ shortfallChoiceDays: value }).success).toBe(false);
  });
});

describe("body / form / khác chuẩn", () => {
  it("trống → gửi giá trị chuẩn; điều khoản chưa đụng → theo chuẩn", () => {
    expect(shortfallTermsBody({ shortfallChoiceDays: "" }, STANDARD)).toEqual({
      shortfallChoiceDays: 7,
      failedDeliveryFeeClause: true,
    });
    expect(
      shortfallTermsBody({ shortfallChoiceDays: "10", failedDeliveryFeeClause: false }, STANDARD),
    ).toEqual({ shortfallChoiceDays: 10, failedDeliveryFeeClause: false });
  });
  it("BE cũ không trả chuẩn → mặc định 7 ngày, không gửi điều khoản", () => {
    expect(shortfallTermsBody({}, null)).toEqual({ shortfallChoiceDays: 7 });
  });
  it("hợp đồng → form: giá trị của hợp đồng, không có thì chuẩn", () => {
    expect(
      shortfallTermsForm({
        shortfallChoiceDays: 14,
        failedDeliveryFeeClause: false,
        standardTerms: STANDARD,
      }),
    ).toEqual({ shortfallChoiceDays: "14", failedDeliveryFeeClause: false });
    expect(
      shortfallTermsForm({
        shortfallChoiceDays: null,
        failedDeliveryFeeClause: null,
        standardTerms: STANDARD,
      }),
    ).toEqual({ shortfallChoiceDays: "7", failedDeliveryFeeClause: true });
  });
  it("khác chuẩn (BR-28) khi hạn khác 7 hoặc bỏ điều khoản; bằng chuẩn / trống → không", () => {
    expect(shortfallTermsNonstandard({ shortfallChoiceDays: "7" }, STANDARD)).toBe(false);
    expect(shortfallTermsNonstandard({ shortfallChoiceDays: "" }, STANDARD)).toBe(false);
    expect(shortfallTermsNonstandard({ shortfallChoiceDays: "10" }, STANDARD)).toBe(true);
    expect(shortfallTermsNonstandard({ failedDeliveryFeeClause: false }, STANDARD)).toBe(true);
    expect(shortfallTermsNonstandard({ failedDeliveryFeeClause: false }, null)).toBe(false);
  });
});
