import { describe, expect, it } from "vitest";

import {
  CANCEL_UNDELIVERED_DEFAULTS,
  LOST_CLOSURE_DEFAULTS,
  cancelUndeliveredSchema,
  lostClosureInputSchema,
} from "./delivery-failure-input-schemas";

import type { TerminationContext } from "./delivery-failure-input-schemas";

const OPEN_CASE: TerminationContext = {
  needsCause: true,
  strayRecord: false,
  otherOpenCaseIds: [],
};
const base = {
  ...CANCEL_UNDELIVERED_DEFAULTS,
  note: "Khách huỷ",
  cause: "REFUSED",
  basis: "AGREED",
};

describe("cancelUndeliveredSchema — chấm dứt theo ngữ cảnh ca (§2.C')", () => {
  it("ca OPEN, không giữ phí → note + cause + basis; không gửi agreedFee / feeBearer / otherCauses", () => {
    expect(cancelUndeliveredSchema(OPEN_CASE).parse(base)).toEqual({
      note: "Khách huỷ",
      cause: "REFUSED",
      basis: "AGREED",
    });
  });

  it("ca OPEN thiếu nguyên nhân / căn cứ → lỗi đúng ô", () => {
    const result = cancelUndeliveredSchema(OPEN_CASE).safeParse({ ...base, cause: "", basis: "" });
    expect(result.success).toBe(false);
    expect(result.error?.issues.map((issue) => issue.path[0]).sort()).toEqual(["basis", "cause"]);
  });

  it("ca REDELIVERY: không cần nguyên nhân (BE giữ nguyên nhân lúc quyết), có chọn cũng không gửi", () => {
    const context = { ...OPEN_CASE, needsCause: false };
    expect(cancelUndeliveredSchema(context).parse({ ...base, cause: "" })).toEqual({
      note: "Khách huỷ",
      basis: "AGREED",
    });
  });

  it("ca OPEN khác của đơn → phải có nguyên nhân cho TỪNG ca", () => {
    const context = { ...OPEN_CASE, otherOpenCaseIds: ["c-2", "c-3"] };
    const missing = cancelUndeliveredSchema(context).safeParse({
      ...base,
      otherCauses: { "c-2": "CUSTOMER_ABSENT" },
    });
    expect(missing.success).toBe(false);
    expect(missing.error?.issues[0]?.path).toEqual(["otherCauses", "c-3"]);
    expect(
      cancelUndeliveredSchema(context).parse({
        ...base,
        otherCauses: { "c-2": "CUSTOMER_ABSENT", "c-3": "OTHER" },
      }).otherCauses,
    ).toEqual({ "c-2": "CUSTOMER_ABSENT", "c-3": "OTHER" });
  });

  it("bản ghi lạc: không cần căn cứ, KHÔNG gửi phí dù ô phí còn bật", () => {
    const stray: TerminationContext = { needsCause: true, strayRecord: true, otherOpenCaseIds: [] };
    expect(
      cancelUndeliveredSchema(stray).parse({
        ...base,
        basis: "",
        withFee: true,
        feeAmount: "100000",
      }),
    ).toEqual({ note: "Khách huỷ", cause: "REFUSED" });
  });

  it("giữ phí → cần đủ số tiền, lý do, nội dung và bên chịu phí (D50)", () => {
    const withFee = { ...base, withFee: true, feeAmount: "100000" };
    expect(cancelUndeliveredSchema(OPEN_CASE).safeParse(withFee).success).toBe(false);
    const full = { ...withFee, feeReason: "Hàng đã in", feeDetail: "Giữ tiền in 50 thùng" };
    expect(cancelUndeliveredSchema(OPEN_CASE).safeParse(full).success).toBe(false);
    expect(cancelUndeliveredSchema(OPEN_CASE).parse({ ...full, feeBearer: "COMPANY" })).toEqual({
      note: "Khách huỷ",
      cause: "REFUSED",
      basis: "AGREED",
      agreedFee: { amount: 100000, reason: "Hàng đã in", detail: "Giữ tiền in 50 thùng" },
      feeBearer: "COMPANY",
    });
  });

  it("m3: bên chịu phí đã chọn mà không giữ phí → không gửi feeBearer", () => {
    expect(cancelUndeliveredSchema(OPEN_CASE).parse({ ...base, feeBearer: "COMPANY" })).toEqual({
      note: "Khách huỷ",
      cause: "REFUSED",
      basis: "AGREED",
    });
  });

  it("ghi chú bắt buộc, tối đa 1000", () => {
    expect(cancelUndeliveredSchema(OPEN_CASE).safeParse({ ...base, note: " " }).success).toBe(
      false,
    );
    expect(
      cancelUndeliveredSchema(OPEN_CASE).safeParse({ ...base, note: "x".repeat(1001) }).success,
    ).toBe(false);
  });
});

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
