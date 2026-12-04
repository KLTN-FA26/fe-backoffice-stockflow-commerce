import { describe, expect, it } from "vitest";

import { QUOTE_ACCEPTED, QUOTE_DRAFT_PLATE_UNPRICED, QUOTE_ROW } from "../__fixtures__/quote-ds02";
import { toQuoteBody, toQuoteFormValues } from "../form-body";
import { quoteFormSchema } from "../form-schemas";
import { quoteDtoSchema, quotePageDtoSchema } from "../schemas";
import { lineAmount, previewTotals, tierPrice } from "../selectors";
import { PROJECT_ID } from "./project-picker";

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

describe("quote form → BE body", () => {
  const base = {
    customerId: QUOTE_ACCEPTED.customerId,
    projectId: PROJECT_ID,
    validUntil: "2099-12-31",
    requestedDeliveryDate: "",
    terms: "",
    lines: [{ sku: "LY-GIAY-DEMO-12OZ-XANH", cartons: "60", cartonPrice: "1200000", tiers: [] }],
    plateFees: [{ sku: "LY-GIAY-DEMO-12OZ-XANH", amount: "1500000" }],
  };

  it("F3: the carton price goes to the BE as `cartonPrice`; plate fee sent with its sku and amount", () => {
    const body = toQuoteBody(quoteFormSchema.parse(base));
    // VC-10 (HOP-DONG-API shipping-fee §1.2): one batch by default, its split always sent.
    expect(body.lines).toEqual([
      { sku: "LY-GIAY-DEMO-12OZ-XANH", cartons: 60, cartonPrice: 1_200_000, batchCartons: [60] },
    ]);
    expect(body.fees).toEqual([
      { kind: "PLATE_FEE", sku: "LY-GIAY-DEMO-12OZ-XANH", amount: 1500000 },
    ]);
  });

  it("F3: a line needs a carton price", () => {
    const result = quoteFormSchema.safeParse({
      ...base,
      lines: [{ ...base.lines[0], cartonPrice: "" }],
    });
    expect(result.error?.issues.map((issue) => issue.path.join("."))).toEqual([
      "lines.0.cartonPrice",
    ]);
  });

  it("a SKU appears on one line only; the shipping fee is no longer typed (VC-1)", () => {
    const result = quoteFormSchema.safeParse({ ...base, lines: [base.lines[0], base.lines[0]] });
    const paths = result.error?.issues.map((issue) => issue.path.join(".")) ?? [];
    expect(paths).toEqual(expect.arrayContaining(["lines.1.sku"]));
    expect(toQuoteBody(quoteFormSchema.parse(base)).fees).not.toContainEqual(
      expect.objectContaining({ kind: "SHIPPING_FEE" }),
    );
  });

  describe("giá một thùng (F3) và bậc giá cũ", () => {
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
    it("dòng cũ giữ bậc giá khi chưa nhập giá thùng; dưới bậc đầu → lỗi ở ô giá", () => {
      const legacy = {
        cartonPrice: "",
        cartons: "10",
        tiers: [{ minQuantity: "20", unitPrice: "1000" }],
      };
      expect(issuesOf(legacy)).toEqual([
        ["lines.0.cartonPrice", expect.stringContaining("20 thùng")],
      ]);
      expect(issuesOf({ ...legacy, cartons: "25" })).toEqual([]);
      const body = toQuoteBody(
        quoteFormSchema.parse({ ...base, lines: [{ ...base.lines[0], ...legacy, cartons: "25" }] }),
      );
      expect(body.lines[0]).toEqual(
        expect.objectContaining({ tiers: [{ minQuantity: 20, unitPrice: 1000 }] }),
      );
      expect(body.lines[0]).not.toHaveProperty("cartonPrice");
    });
    it("nhập giá thùng trên dòng cũ thì thay hết bậc giá", () => {
      const body = toQuoteBody(
        quoteFormSchema.parse({
          ...base,
          lines: [
            {
              ...base.lines[0],
              cartonPrice: "900000",
              tiers: [{ minQuantity: "20", unitPrice: "1000" }],
            },
          ],
        }),
      );
      expect(body.lines[0]).toEqual(expect.objectContaining({ cartonPrice: 900_000 }));
      expect(body.lines[0]).not.toHaveProperty("tiers");
    });
  });
});

describe("QF — số đợt giao dự kiến và tỉnh / thành giao (HOP-DONG-API-2 §C1)", () => {
  const base = {
    customerId: QUOTE_ACCEPTED.customerId,
    projectId: PROJECT_ID,
    validUntil: "2099-12-31",
    requestedDeliveryDate: "",
    terms: "",
    lines: [{ sku: "LY-GIAY-DEMO-12OZ-XANH", cartons: "60", cartonPrice: "1200000", tiers: [] }],
    plateFees: [],
    plannedDeliveryBatches: "1",
    deliveryProvinceCode: "",
    deliveryProvinceName: "",
  };
  const issuesOf = (patch: object) =>
    quoteFormSchema
      .safeParse({ ...base, ...patch })
      .error?.issues.map((issue) => issue.path.join(".")) ?? [];

  it("DTO đọc ba trường khi BE gửi, vắng (BE cũ / chưa đặt) thì là null", () => {
    const withPlan = quoteDtoSchema.parse({
      ...QUOTE_ACCEPTED,
      plannedDeliveryBatches: 3,
      deliveryProvinceCode: "79",
      deliveryProvinceName: "Thành phố Hồ Chí Minh",
    });
    expect(withPlan).toMatchObject({
      plannedDeliveryBatches: 3,
      deliveryProvinceCode: "79",
      deliveryProvinceName: "Thành phố Hồ Chí Minh",
    });
    const without = quoteDtoSchema.parse(QUOTE_ACCEPTED);
    expect(without.plannedDeliveryBatches).toBeNull();
    expect(without.deliveryProvinceCode).toBeNull();
    expect(without.deliveryProvinceName).toBeNull();
  });

  it("số đợt từ 1 đến 20; 0, 21, chữ và trống bị chặn (VC-10: luôn có số đợt)", () => {
    expect(issuesOf({ plannedDeliveryBatches: "1" })).toEqual([]);
    // 60 cartons over 20 batches: every batch keeps 3 cartons (§1.2 rule 3).
    expect(issuesOf({ plannedDeliveryBatches: "20" })).toEqual([]);
    for (const bad of ["0", "21", "2a", ""])
      expect(issuesOf({ plannedDeliveryBatches: bad })).toEqual(["plannedDeliveryBatches"]);
  });

  it("tỉnh / thành: đủ mã và tên, hoặc không có gì — thiếu một trong hai là lỗi ở deliveryProvinceName", () => {
    expect(issuesOf({ deliveryProvinceCode: "79", deliveryProvinceName: "TP HCM" })).toEqual([]);
    expect(issuesOf({ deliveryProvinceCode: "79" })).toEqual(["deliveryProvinceName"]);
    expect(issuesOf({ deliveryProvinceName: "TP HCM" })).toEqual(["deliveryProvinceName"]);
  });

  it("body gửi BE: số đợt luôn có (VC-10); tỉnh có khi chọn, bỏ hẳn khi trống", () => {
    const body = toQuoteBody(
      quoteFormSchema.parse({
        ...base,
        plannedDeliveryBatches: "3",
        deliveryProvinceCode: "79",
        deliveryProvinceName: "Thành phố Hồ Chí Minh",
      }),
    );
    expect(body).toMatchObject({
      plannedDeliveryBatches: 3,
      deliveryProvinceCode: "79",
      deliveryProvinceName: "Thành phố Hồ Chí Minh",
    });
    const empty = toQuoteBody(quoteFormSchema.parse(base));
    expect(empty.plannedDeliveryBatches).toBe(1);
    expect(empty).not.toHaveProperty("deliveryProvinceCode");
    expect(empty).not.toHaveProperty("deliveryProvinceName");
  });

  it("sửa báo giá: form đọc lại giá trị đã lưu", () => {
    const quote = quoteDtoSchema.parse({
      ...QUOTE_DRAFT_PLATE_UNPRICED,
      plannedDeliveryBatches: 2,
      deliveryProvinceCode: "01",
      deliveryProvinceName: "Thành phố Hà Nội",
    });
    expect(toQuoteFormValues(quote)).toMatchObject({
      plannedDeliveryBatches: "2",
      deliveryProvinceCode: "01",
      deliveryProvinceName: "Thành phố Hà Nội",
    });
  });
});
