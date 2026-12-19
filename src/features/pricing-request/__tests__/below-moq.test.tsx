/**
 * Ghi chú dưới tối thiểu (HOP-DONG-API-L6 §F(1)): dòng dưới MOQ không bị chặn nhưng phải ghi lý do (tối đa 500); 400
 * PRICING_REQUEST_BELOW_MOQ_NOTE_REQUIRED gắn vào ô `belowMoqNote`; mock làm như BE.
 */
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { ApiError } from "@/lib/api/error";
import { belowMoqRefusal, mockMoqOf } from "@/lib/api/mock-pricing-moq";

import { NoteFields } from "../components/form/NoteFields";
import { pricingFieldErrors } from "../errors";
import { belowMoq, pricingRequestFormSchema } from "../input-schemas";
import { bodyFromForm, formFromRequest } from "../selectors";
import { pricingRequest } from "./fixtures";

const base = () => ({ ...formFromRequest(pricingRequest()), revisionReason: null });
const withMoq = (moq: number | null) => {
  const form = base();
  return { ...form, lines: form.lines.map((line) => ({ ...line, moq })) };
};
const pathsOf = (form: unknown) => {
  const result = pricingRequestFormSchema.safeParse(form);
  return result.success ? [] : result.error.issues.map((issue) => issue.path.join("."));
};

describe("belowMoqNote", () => {
  it("dòng dưới MOQ: thiếu lý do → lỗi ô belowMoqNote; có lý do → hợp lệ, body gửi lý do đã cắt khoảng trắng", () => {
    const form = withMoq(100); // fixture: 40 thùng
    expect(belowMoq(form.lines[0]!)).toBe(true);
    expect(pathsOf(form)).toContain("belowMoqNote");
    const noted = { ...form, belowMoqNote: "  Khách thử thị trường  " };
    expect(pathsOf(noted)).toEqual([]);
    expect(bodyFromForm(noted).belowMoqNote).toBe("Khách thử thị trường");
  });

  it("không dòng nào dưới MOQ (hoặc MOQ chưa biết) → không bắt buộc, body gửi null", () => {
    expect(pathsOf(withMoq(10))).toEqual([]);
    expect(pathsOf(withMoq(null))).toEqual([]);
    expect(bodyFromForm(withMoq(null)).belowMoqNote).toBeNull();
  });

  it("quá 500 ký tự → lỗi", () => {
    expect(pathsOf({ ...withMoq(100), belowMoqNote: "x".repeat(501) })).toContain("belowMoqNote");
  });

  it("400 PRICING_REQUEST_BELOW_MOQ_NOTE_REQUIRED → lỗi ô belowMoqNote; mã khác → không ô nào", () => {
    const below = new ApiError(400, "PRICING_REQUEST_BELOW_MOQ_NOTE_REQUIRED", "x");
    expect(pricingFieldErrors(below)).toEqual({ belowMoqNote: expect.any(String) });
    expect(pricingFieldErrors(new ApiError(400, "VALIDATION_FAILED", "x"))).toEqual({});
  });

  it("ô lý do hiện khi có dòng dưới MOQ (bắt buộc), ẩn khi không có", () => {
    const { rerender } = render(<NoteFields form={withMoq(100)} errors={{}} onChange={vi.fn()} />);
    expect(screen.getByLabelText(/Lý do dưới tối thiểu/)).toBeRequired();
    rerender(<NoteFields form={withMoq(10)} errors={{}} onChange={vi.fn()} />);
    expect(screen.queryByLabelText(/Lý do dưới tối thiểu/)).not.toBeInTheDocument();
    rerender(
      <NoteFields form={withMoq(null)} errors={{ belowMoqNote: "Ghi lý do" }} onChange={vi.fn()} />,
    );
    expect(screen.getByLabelText(/Lý do dưới tối thiểu/)).toBeInTheDocument();
  });

  it("mock: MOQ là bậc đầu giá chuẩn của quy cách gốc; dưới MOQ không ghi chú → 400 kèm skus", () => {
    expect(mockMoqOf("LY-GIAY-DEMO-12OZ")).toBe(10);
    expect(mockMoqOf("KHONG-CO-GIA")).toBeNull();
    const refusal = belowMoqRefusal([{ sku: "LY-GIAY-DEMO-12OZ", cartons: 5 }], null);
    expect(refusal?.status).toBe(400);
    expect(refusal?.data).toMatchObject({
      errorCode: "PRICING_REQUEST_BELOW_MOQ_NOTE_REQUIRED",
      details: { skus: ["LY-GIAY-DEMO-12OZ"] },
    });
    expect(belowMoqRefusal([{ sku: "LY-GIAY-DEMO-12OZ", cartons: 5 }], "Thử")).toBeNull();
    expect(belowMoqRefusal([{ sku: "LY-GIAY-DEMO-12OZ", cartons: 10 }], null)).toBeNull();
  });
});
