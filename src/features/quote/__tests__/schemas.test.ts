import { describe, expect, it } from "vitest";

import { QUOTE_ACCEPTED, QUOTE_DRAFT_PLATE_UNPRICED, QUOTE_ROW } from "../__fixtures__/quote-ds02";
import { toQuoteBody, toQuoteFormValues } from "../form-body";
import { quoteFormSchema } from "../form-schemas";
import { quoteDtoSchema, quotePageDtoSchema } from "../schemas";
import { lineAmount, previewTotals, tierPrice } from "../selectors";

describe("quote DTO (BE QuoteResponse, seed QT-20261120-9001)", () => {
  it("parses the real shape; omitted nulls read as null", () => {
    const quote = quoteDtoSchema.parse(QUOTE_ACCEPTED);
    expect(quote.lines[0]).toMatchObject({
      cartons: 60,
      unitsPerCarton: 1000,
      units: 60000,
      moq: 20,
    });
    expect(quote.lines[0]?.designSnapshotId).toBeNull();
    expect(quote.customerFeedback).toBeNull();
    expect(quote.accepted?.total).toBe(77550000);
  });

  it("a draft with an unpriced plate fee parses with amount null and no totals", () => {
    const quote = quoteDtoSchema.parse(QUOTE_DRAFT_PLATE_UNPRICED);
    expect(quote.fees[0]).toMatchObject({ kind: "PLATE_FEE", amount: null });
    expect(quote.proposed).toBeNull();
  });

  it("QuoteRowResponse has no payment term and parses in a 0-based page", () => {
    const page = quotePageDtoSchema.parse({
      items: [QUOTE_ROW],
      page: 0,
      size: 15,
      totalElements: 1,
      totalPages: 1,
      hasNext: false,
      hasPrevious: false,
    });
    expect(page.items[0]?.convertedOrderId).toBe(QUOTE_ROW.convertedOrderId);
  });
});

describe("TC-F03-02 — line amount and totals", () => {
  const [line] = QUOTE_ACCEPTED.lines;
  if (!line) throw new Error("fixture thiếu dòng");
  it("line amount = cartons × units per carton × tier price, as BE", () => {
    const price = tierPrice(line.tiers, 60);
    expect(price).toBe(1150);
    expect(lineAmount(60, 1000, price ?? 0)).toBe(line.proposedLineTotal);
  });

  it("below the lowest tier (MOQ) there is no price", () => {
    expect(tierPrice(line.tiers, 10)).toBeNull();
  });

  it("total = Σ lines + fees + tax equals BE `proposed`", () => {
    const totals = previewTotals(
      [{ amount: 69000000, taxRate: line.taxRate }],
      [{ amount: 1500000, taxRate: 10 }],
    );
    expect(totals).toEqual(QUOTE_ACCEPTED.proposed);
  });
});

describe("quote form → BE body (EditQuote, HOP-DONG-API 2026-12-18 §6.2)", () => {
  const base = {
    validUntil: "2099-12-31",
    terms: "",
    lines: [{ lineId: "L1", sku: "LY-GIAY-DEMO-12OZ-XANH", cartons: "60", cartonPrice: "1200000" }],
    plateFees: [{ sku: "LY-GIAY-DEMO-12OZ-XANH", amount: "1500000" }],
  };

  it("one carton price per line by lineId; plate fee sent with its sku and amount; nothing else", () => {
    const body = toQuoteBody(quoteFormSchema.parse(base));
    expect(body.lines).toEqual([{ lineId: "L1", cartonPrice: 1_200_000 }]);
    expect(body.fees).toEqual([
      { kind: "PLATE_FEE", sku: "LY-GIAY-DEMO-12OZ-XANH", amount: 1500000 },
    ]);
    for (const gone of ["customerId", "projectId", "plannedDeliveryBatches", "deliveryAddressId"])
      expect(body).not.toHaveProperty(gone);
    expect(body.fees).not.toContainEqual(expect.objectContaining({ kind: "SHIPPING_FEE" }));
  });

  it("the carton price is required (EditQuote `cartonPrice` NotNull)", () => {
    const result = quoteFormSchema.safeParse({
      ...base,
      lines: [{ ...base.lines[0], cartonPrice: "" }],
    });
    expect(result.error?.issues.map((issue) => issue.path.join("."))).toEqual([
      "lines.0.cartonPrice",
    ]);
  });

  describe("giá một thùng (F3)", () => {
    const issuesOf = (line: object) =>
      quoteFormSchema
        .safeParse({ ...base, lines: [{ ...base.lines[0], ...line }] })
        .error?.issues.map((issue) => [issue.path.join("."), issue.message] as const) ?? [];

    it("không chia hết cho số cái / thùng đã biết → lỗi ở ô giá, nêu số cái / thùng", () => {
      expect(issuesOf({ cartonPrice: "1234567", unitsPerCarton: 1000 })).toEqual([
        ["lines.0.cartonPrice", expect.stringContaining("1.000 cái/thùng")],
      ]);
    });
    it("chưa biết số cái / thùng → để BE kiểm khi lưu", () => {
      expect(issuesOf({ cartonPrice: "1234567", unitsPerCarton: null })).toEqual([]);
    });
    it("giá không phải số nguyên dương → lỗi ở ô giá", () => {
      expect(issuesOf({ cartonPrice: "0" })).toEqual([
        ["lines.0.cartonPrice", expect.stringContaining("≥ 1")],
      ]);
    });
  });

  it("sửa báo giá cũ nhiều bậc: ô giá trống, phải định giá lại; báo giá một giá đọc lại giá thùng", () => {
    const legacy = toQuoteFormValues(quoteDtoSchema.parse(QUOTE_DRAFT_PLATE_UNPRICED));
    expect(legacy.lines[0]).toMatchObject({
      lineId: QUOTE_DRAFT_PLATE_UNPRICED.lines[0]?.id,
      cartonPrice: "",
    });
    const single = toQuoteFormValues(
      quoteDtoSchema.parse({
        ...QUOTE_DRAFT_PLATE_UNPRICED,
        lines: [
          { ...QUOTE_DRAFT_PLATE_UNPRICED.lines[0], tiers: [{ minQuantity: 60, unitPrice: 1150 }] },
        ],
      }),
    );
    expect(single.lines[0]?.cartonPrice).toBe("1150000");
  });
});

describe("số đợt, tỉnh / thành, yêu cầu giá — chỉ đọc từ BE (§6.7)", () => {
  it("DTO đọc các trường khi BE gửi, vắng (BE cũ / chưa đặt) thì là null / rỗng", () => {
    const withPlan = quoteDtoSchema.parse({
      ...QUOTE_ACCEPTED,
      plannedDeliveryBatches: 3,
      deliveryProvinceCode: "79",
      deliveryProvinceName: "Thành phố Hồ Chí Minh",
      pricingRequest: { id: "pr1", requestNumber: "YCG-1", revisionNo: 2, status: "COSTED" },
      batchesFixed: true,
    });
    expect(withPlan).toMatchObject({
      plannedDeliveryBatches: 3,
      deliveryProvinceCode: "79",
      pricingRequest: { id: "pr1", revisionNo: 2, pendingRevision: null },
      batchesFixed: true,
    });
    const without = quoteDtoSchema.parse(QUOTE_ACCEPTED);
    expect([without.plannedDeliveryBatches, without.pricingRequest]).toEqual([null, null]);
    expect([without.batchAmounts, without.batchesFixed]).toEqual([[], false]);
  });

  it("form sửa không mang số đợt, tỉnh hay địa chỉ", () => {
    const values = toQuoteFormValues(
      quoteDtoSchema.parse({
        ...QUOTE_DRAFT_PLATE_UNPRICED,
        plannedDeliveryBatches: 2,
        deliveryProvinceCode: "01",
      }),
    );
    for (const gone of ["plannedDeliveryBatches", "deliveryProvinceCode", "deliveryAddressId"])
      expect(values).not.toHaveProperty(gone);
  });
});
