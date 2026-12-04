/**
 * Pricing plan 2026-12-03 (flow audit round 2 B1, B4, B5): the quote reads CARTON_SURCHARGE fees and the shipping fee
 * detail leniently; a draft opened again re-sends each line's surcharge per carton with its reason and the plate fee's own
 * VAT rate (a re-save must not drop them); the helpers behind the band picker and the read-only fee line.
 */
import { describe, expect, it } from "vitest";

import { QUOTE_ACCEPTED, SKU } from "../__fixtures__/quote-ds02";
import { toQuoteBody, toQuoteFormValues } from "../form-body";
import { quoteFormSchema } from "../form-schemas";
import {
  cartonSurchargeAmount,
  cartonSurchargeText,
  distanceSuggestion,
  offersBandPicker,
  shippingFeeDiffers,
} from "../pricing-selectors";
import { quoteSaveBodySchema } from "../request-schemas";
import { quoteDtoSchema } from "../schemas";
import { distanceShippingFeeSchema } from "../quote-pricing-schemas";

const SURCHARGED = {
  ...QUOTE_ACCEPTED,
  status: "DRAFT",
  lines: QUOTE_ACCEPTED.lines.map((line) => ({
    ...line,
    cartonPrice: 1_150_000,
    cartonSurchargePerCarton: 1500,
    cartonSurchargeReason: "Đơn ít thùng",
  })),
  fees: [
    { ...QUOTE_ACCEPTED.fees[0], taxRate: 8 },
    {
      id: "3e3f4051-6b7c-4d8e-9f0a-1b2c3d4e5f61",
      kind: "CARTON_SURCHARGE",
      sku: SKU,
      amount: 90_000,
      taxClass: "STANDARD",
      taxRate: 10,
      reason: "Đơn ít thùng",
      cartonSurchargePerCarton: 1500,
      cartons: 60,
    },
    { id: "4e3f4051-6b7c-4d8e-9f0a-1b2c3d4e5f62", kind: "SOMETHING_NEW", amount: 1 },
  ],
  shippingFeeDetail: {
    revision: 2,
    sent: true,
    status: "ROAD",
    km: 25.4,
    bandCode: "B2",
    batches: [{ batchNo: 1, volumeM3: 4.8, fee: 480_000 }],
    distanceFee: 480_000,
    shippingFee: 500_000,
  },
};

describe("Đọc báo giá có phụ phí theo thùng và phí vận chuyển theo khoảng cách", () => {
  it("CARTON_SURCHARGE đọc đủ; loại phí lạ thành UNKNOWN; shippingFeeDetail đọc với mặc định", () => {
    const quote = quoteDtoSchema.parse(SURCHARGED);
    expect(quote.fees.map((fee) => fee.kind)).toEqual(["PLATE_FEE", "CARTON_SURCHARGE", "UNKNOWN"]);
    expect(quote.fees[1]).toMatchObject({ reason: "Đơn ít thùng", cartons: 60 });
    expect(quote.lines[0]).toMatchObject({ cartonSurchargePerCarton: 1500 });
    expect(quote.shippingFeeDetail).toMatchObject({
      sent: true,
      bandChosenByHand: false,
      unmeasuredSkus: [],
      policyVersionNo: null,
    });
    expect(quote.shippingFeeDetail?.batches[0]).toMatchObject({ minimumApplied: false });
  });

  it("trạng thái khoảng cách lạ đọc thành UNKNOWN, không làm hỏng ước tính", () => {
    const fee = distanceShippingFeeSchema.parse({ status: "NEW_STATUS", batches: null });
    expect(fee).toMatchObject({ status: "UNKNOWN", batches: [], suggestedSurchargePerCarton: {} });
  });

  it("lưu lại nháp gửi lại phụ phí / thùng + lý do của dòng và VAT riêng của phí khuôn", () => {
    const values = quoteFormSchema.parse({
      ...toQuoteFormValues(quoteDtoSchema.parse(SURCHARGED)),
      projectId: "f0000000-0000-4000-8000-000000000001",
    });
    const body = quoteSaveBodySchema.parse(toQuoteBody(values));
    expect(body.lines[0]).toMatchObject({
      cartonSurchargePerCarton: 1500,
      cartonSurchargeReason: "Đơn ít thùng",
    });
    expect(body.fees).toEqual([{ kind: "PLATE_FEE", sku: SKU, amount: 1_500_000, taxRate: 8 }]);
  });

  it("phụ phí không kèm lý do (hoặc ngược lại) bị chặn ở form", () => {
    const base = toQuoteFormValues(quoteDtoSchema.parse(SURCHARGED));
    const line = base.lines[0];
    if (!line) throw new Error("fixture has a line");
    const issues = (perCarton: string, reason: string) =>
      (
        quoteFormSchema.safeParse({
          ...base,
          lines: [{ ...line, cartonSurchargePerCarton: perCarton, cartonSurchargeReason: reason }],
        }).error?.issues ?? []
      ).map((issue) => issue.path.join("."));
    expect(issues("1500", "")).toContain("lines.0.cartonSurchargeReason");
    expect(issues("", "Lý do")).toContain("lines.0.cartonSurchargeReason");
    expect(issues("0", "Lý do")).toContain("lines.0.cartonSurchargePerCarton");
    expect(issues("1500", "Lý do")).not.toContain("lines.0.cartonSurchargeReason");
  });

  it("báo giá bổ sung: xoá phụ phí đã thoả thuận của dòng sửa → gửi cartonSurchargePerCarton 0, không lý do", () => {
    const base = toQuoteFormValues(quoteDtoSchema.parse(SURCHARGED));
    const line = base.lines[0];
    if (!line) throw new Error("fixture has a line");
    expect(line.cartonSurchargeSaved).toBe("1500");
    const bodyOf = (amendsOrderLineId: string) =>
      quoteSaveBodySchema.parse(
        toQuoteBody(
          quoteFormSchema.parse({
            ...base,
            projectId: "f0000000-0000-4000-8000-000000000001",
            lines: [
              {
                ...line,
                amendsOrderLineId,
                cartonSurchargePerCarton: "",
                cartonSurchargeReason: "",
              },
            ],
          }),
        ),
      ).lines[0];
    const amending = bodyOf("a0000000-0000-4000-8000-000000000001");
    expect(amending).toMatchObject({ cartonSurchargePerCarton: 0 });
    expect(amending).not.toHaveProperty("cartonSurchargeReason");
    // Not an amending line: an omitted surcharge already removes it; 0 is never sent.
    expect(bodyOf("")).not.toHaveProperty("cartonSurchargePerCarton");
  });

  it("cartonSurchargePerCarton 0 chỉ hợp lệ trên dòng sửa đơn, không kèm lý do", () => {
    const line = { sku: SKU, cartons: 60, batchCartons: [60], cartonPrice: 1_000_000 };
    const ok = (extra: Record<string, unknown>) =>
      quoteSaveBodySchema.safeParse({
        validUntil: "2026-12-31T16:59:59.000Z",
        plannedDeliveryBatches: 1,
        lines: [{ ...line, ...extra }],
        fees: [],
      }).success;
    expect(
      ok({
        cartonSurchargePerCarton: 0,
        amendsOrderLineId: "a0000000-0000-4000-8000-000000000001",
      }),
    ).toBe(true);
    expect(ok({ cartonSurchargePerCarton: 0 })).toBe(false);
    expect(
      ok({
        cartonSurchargePerCarton: 0,
        cartonSurchargeReason: "Lý do",
        amendsOrderLineId: "a0000000-0000-4000-8000-000000000001",
      }),
    ).toBe(false);
  });
});

describe("Helper của phí theo khoảng cách và phụ phí theo thùng", () => {
  const fee = distanceShippingFeeSchema.parse({
    status: "NO_ORIGIN",
    km: null,
    suggestedSurchargePerCarton: { [SKU]: 8000 },
  });

  it("chỉ mở chọn mốc khi không có km đường bộ", () => {
    expect(offersBandPicker(fee)).toBe(true);
    expect(offersBandPicker({ status: "BAND_BY_HAND", km: null })).toBe(true);
    expect(offersBandPicker({ status: "ROAD", km: 12 })).toBe(false);
    expect(offersBandPicker({ status: "NOTHING_ESTIMABLE", km: null })).toBe(false);
    expect(offersBandPicker(null)).toBe(false);
  });

  it("gợi ý phụ phí theo SKU (không phân biệt hoa thường, có khoảng trắng)", () => {
    expect(distanceSuggestion(fee, ` ${SKU.toLowerCase()} `)).toBe(8000);
    expect(distanceSuggestion(fee, "KHAC")).toBeNull();
    expect(distanceSuggestion(null, SKU)).toBeNull();
  });

  it("dòng CARTON_SURCHARGE đọc là đơn giá/thùng × số thùng · lý do", () => {
    const [plate, surcharge] = quoteDtoSchema.parse(SURCHARGED).fees;
    if (!plate || !surcharge) throw new Error("fixture has both fees");
    expect(cartonSurchargeText(surcharge)).toMatch(/^1\.500\s₫\/thùng × 60 thùng · Đơn ít thùng$/);
    expect(cartonSurchargeText(plate)).toBeNull();
    expect(cartonSurchargeAmount("1500", "60")).toBe(90_000);
    expect(cartonSurchargeAmount("", "60")).toBeNull();
    expect(shippingFeeDiffers({ distanceFee: 480_000, shippingFee: 500_000 })).toBe(true);
    expect(shippingFeeDiffers({ distanceFee: 480_000, shippingFee: null })).toBe(false);
  });
});
