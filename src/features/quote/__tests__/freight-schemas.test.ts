/**
 * Shipping fee of a quote — schemas (HOP-DONG-API shipping-fee-2026-12-01 §1.2, §1.6, §3.3): the DTO with the new fields,
 * the form refines (batch rules 1–3 of 14 BR-33 sửa 2026-12-01, surcharge bounds of VC-2), the strict request bodies.
 */
import { describe, expect, it } from "vitest";

import { QUOTE_ACCEPTED, QUOTE_DRAFT_PLATE_UNPRICED, SKU } from "../__fixtures__/quote-ds02";
import { BUDGET_PRICED, FREIGHT_READY } from "../__fixtures__/quote-freight";
import { emptyQuoteForm, toQuoteBody, toQuoteFormValues } from "../form-body";
import { PROJECT_ID } from "./project-picker";
import { quoteFormSchema } from "../form-schemas";
import { freightReadiness, freightSendBlockReason } from "../freight-selectors";
import { quoteSaveBodySchema } from "../request-schemas";
import { quoteDtoSchema } from "../schemas";
import {
  quoteShippingBudgetInputSchema,
  quoteShippingBudgetSchema,
} from "../shipping-budget-schemas";

import type { QuoteFormValues } from "../types";

const OTHER = "LY-GIAY-DEMO-16OZ-DO";

function form(lines: QuoteFormValues["lines"], batches = "2"): QuoteFormValues {
  return {
    ...emptyQuoteForm("c0000000-0000-4000-8000-000000000001", PROJECT_ID),
    validUntil: "2099-12-31",
    plannedDeliveryBatches: batches,
    lines,
  };
}
const line = (sku: string, cartons: string, batchCartons: string[] = [], surcharge = "") => ({
  sku,
  cartons,
  cartonPrice: "1200000",
  tiers: [],
  batchCartons,
  shippingSurchargePerCarton: surcharge,
});
const messages = (values: QuoteFormValues) =>
  (quoteFormSchema.safeParse(values).error?.issues ?? []).map(
    (issue) => `${issue.path.join(".")}: ${issue.message}`,
  );

describe("DTO báo giá có phí vận chuyển (§3.3 Q2)", () => {
  it("đọc địa chỉ giao, kho, phụ phí từng dòng và ước tính mới nhất", () => {
    const quote = quoteDtoSchema.parse({ ...QUOTE_DRAFT_PLATE_UNPRICED, ...FREIGHT_READY });
    expect(quote.deliveryAddress?.wardName).toBe("Phường Bến Nghé");
    expect(quote.lines[0]?.batchCartons).toEqual([30, 30]);
    expect(quote.lines[0]?.shippingSurchargePerCarton).toBe(7_334);
    expect(quote.freight?.matchesOffer).toBe(true);
  });

  it("báo giá cũ (không có trường nào) vẫn đọc được: không địa chỉ, không ước tính", () => {
    const quote = quoteDtoSchema.parse(QUOTE_ACCEPTED);
    expect(quote.deliveryAddress).toBeNull();
    expect(quote.freight).toBeNull();
    expect(quote.shippingFeeDerived).toBe(false);
  });

  it("response /budget đọc lỏng: nguồn giá lạ (kể cả AHAMOVE_ESTIMATE cũ) thành UNKNOWN, không vỡ màn; không còn trường giá hãng", () => {
    const budget = quoteShippingBudgetSchema.parse({
      ...BUDGET_PRICED,
      batches: [{ ...BUDGET_PRICED.batches[0], priceSource: "AHAMOVE_ESTIMATE" }],
    });
    expect(budget.batches[0]?.priceSource).toBe("UNKNOWN");
    expect(budget.batches[0]).not.toHaveProperty("carrierPriceMissing");
    expect(budget.lines[0]?.budgetSurchargePerCarton).toBe(7_334);
    expect(budget.lines[0]?.suggestedSurchargePerCarton).toBe(8_000);
  });
});

describe("Giá trị mới của review fix 2026-12-01 (§1.3–§1.4, §3.3)", () => {
  it("routeKind UNKNOWN và lý do TOO_MANY_COMPOSITIONS / NOTHING_ESTIMABLE của một đợt là mã thật", () => {
    const budget = quoteShippingBudgetSchema.parse({
      ...BUDGET_PRICED,
      routeKind: "UNKNOWN",
      status: "NOT_PRICED",
      notPricedReason: "TOO_MANY_COMPOSITIONS",
      batches: [
        { ...BUDGET_PRICED.batches[0], status: "NOT_PRICED", notPricedReason: "NOTHING_ESTIMABLE" },
      ],
    });
    expect(budget.routeKind).toBe("UNKNOWN");
    expect(budget.notPricedReason).toBe("TOO_MANY_COMPOSITIONS");
    expect(budget.batches[0]?.notPricedReason).toBe("NOTHING_ESTIMABLE");
  });
});

describe("Form: số thùng từng đợt (14 BR-33 sửa 2026-12-01, §1.2) và phụ phí (VC-2, §1.6)", () => {
  it("chia đều (không gõ ô nào) hợp lệ; gõ tay đủ tổng hợp lệ", () => {
    expect(messages(form([line(SKU, "60"), line(OTHER, "100", ["60", "40"])]))).toEqual([]);
  });

  it("luật 1: số ô khác số đợt → lỗi ở dòng", () => {
    expect(messages(form([line(SKU, "60", ["20", "20", "20"])]))).toContain(
      "lines.0.batchCartons: Có 3 số thùng theo đợt nhưng số đợt dự kiến là 2",
    );
  });

  it("luật 2: tổng các đợt khác số thùng của dòng → lỗi ở dòng", () => {
    expect(messages(form([line(SKU, "60", ["50", "20"])]))).toContain(
      "lines.0.batchCartons: Tổng thùng các đợt là 70, không bằng 60 thùng của dòng",
    );
  });

  it("luật 3: hai dòng 1 thùng chia 3 đợt → đợt 2, 3 trống, lỗi ở số đợt", () => {
    expect(messages(form([line(SKU, "1"), line(OTHER, "1")], "3"))).toContain(
      "plannedDeliveryBatches: Đợt 2, 3 không có thùng nào — giảm số đợt hoặc chuyển thùng sang đợt đó",
    );
  });

  it("số đợt trống hoặc 21 bị chặn", () => {
    expect(messages(form([line(SKU, "60")], ""))).toContain(
      "plannedDeliveryBatches: Số đợt giao từ 1 đến 20",
    );
    expect(messages(form([line(SKU, "60")], "21"))).toContain(
      "plannedDeliveryBatches: Số đợt giao từ 1 đến 20",
    );
  });

  it("phụ phí nguyên 0..10.000.000; trống được khi lưu nháp; 0 hợp lệ", () => {
    expect(messages(form([line(SKU, "60", [], "0")]))).toEqual([]);
    expect(messages(form([line(SKU, "60", [], "")]))).toEqual([]);
    expect(messages(form([line(SKU, "60", [], "10000001")]))).toContain(
      "lines.0.shippingSurchargePerCarton: Cước xe / thùng là số nguyên VND từ 0 đến 10.000.000 đ",
    );
  });

  it("form strict: khoá lạ (phí vận chuyển gõ tay cũ) bị từ chối", () => {
    expect(
      quoteFormSchema.safeParse({ ...form([line(SKU, "60")]), shippingFee: "1" }).success,
    ).toBe(false);
  });
});

describe("Body gửi BE (strict, mirror QuoteRequests §3.3 Q1)", () => {
  it("luôn có số đợt và số thùng từng đợt; phụ phí khi có; không còn dòng SHIPPING_FEE", () => {
    const values = quoteFormSchema.parse({
      ...form([line(SKU, "7", [], "1000"), line(OTHER, "100", ["60", "40"])], "2"),
      deliveryAddressId: "a0000000-0000-4000-8000-000000000001",
      originWarehouseId: "b0000000-0000-4000-8000-000000000001",
      plateFees: [{ sku: SKU, amount: "500000" }],
    });
    const body = quoteSaveBodySchema.parse(toQuoteBody(values));
    expect(body.plannedDeliveryBatches).toBe(2);
    expect(body.lines).toEqual([
      {
        sku: SKU,
        cartons: 7,
        cartonPrice: 1_200_000,
        batchCartons: [4, 3],
        shippingSurchargePerCarton: 1000,
      },
      { sku: OTHER, cartons: 100, cartonPrice: 1_200_000, batchCartons: [60, 40] },
    ]);
    expect(body.fees).toEqual([{ kind: "PLATE_FEE", sku: SKU, amount: 500000 }]);
    expect(body.deliveryAddressId).toBe("a0000000-0000-4000-8000-000000000001");
  });

  it("strict: một khoá BE không biết bị chặn ngay ở FE", () => {
    expect(
      quoteShippingBudgetInputSchema.safeParse({
        originWarehouseId: "b0000000-0000-4000-8000-000000000001",
        deliveryProvinceCode: "79",
        plannedDeliveryBatches: 1,
        lines: [{ sku: SKU, cartons: 1 }],
        extra: true,
      }).success,
    ).toBe(false);
  });

  it("nháp đã lưu → form: chia đều thì ô trống (theo số thùng), chia tay thì giữ số", () => {
    const quote = quoteDtoSchema.parse({
      ...QUOTE_DRAFT_PLATE_UNPRICED,
      ...FREIGHT_READY,
      lines: [{ ...FREIGHT_READY.lines[0], batchCartons: [40, 20] }],
    });
    expect(toQuoteFormValues(quote).lines[0]?.batchCartons).toEqual(["40", "20"]);
    const even = quoteDtoSchema.parse({ ...QUOTE_DRAFT_PLATE_UNPRICED, ...FREIGHT_READY });
    expect(toQuoteFormValues(even).lines[0]?.batchCartons).toEqual([]);
    expect(toQuoteFormValues(even).lines[0]?.shippingSurchargePerCarton).toBe("7334");
  });
});

describe("Điều kiện gửi của phí vận chuyển (§1.7, §1.8, Q5)", () => {
  it("đủ → không chặn; thiếu theo thứ tự BE: địa chỉ → kho → phụ phí → ước tính", () => {
    const ready = quoteDtoSchema.parse({ ...QUOTE_DRAFT_PLATE_UNPRICED, ...FREIGHT_READY });
    expect(freightSendBlockReason(ready)).toBeNull();
    expect(freightReadiness({ ...ready, deliveryAddress: null }).map((i) => i.ok)).toEqual([
      false,
      true,
      true,
      true,
      true,
    ]);
    expect(
      freightSendBlockReason({ ...ready, deliveryAddress: null, originWarehouseId: null }),
    ).toBe("Chọn địa chỉ giao trước khi gửi báo giá.");
    expect(freightSendBlockReason({ ...ready, shippingFeeDerived: false })).toBe(
      "Mỗi dòng cần phụ phí vận chuyển / thùng (được để 0) trước khi gửi.",
    );
    const stale = ready.freight ? { ...ready.freight, matchesOffer: false } : null;
    expect(freightSendBlockReason({ ...ready, freight: stale })).toBe(
      "Hãy ước tính lại ngân sách vận chuyển: dòng hàng, số thùng từng đợt, địa chỉ hoặc kho đã đổi.",
    );
  });

  it("phí theo khoảng cách INCOMPLETE (SKU chưa có kích thước thùng) → chặn gửi với câu riêng", () => {
    const ready = quoteDtoSchema.parse({ ...QUOTE_DRAFT_PLATE_UNPRICED, ...FREIGHT_READY });
    const incomplete = {
      ...ready,
      shippingFeeDetail: {
        status: "INCOMPLETE" as const,
        unmeasuredSkus: ["KH-CUP-01"],
      } as unknown as NonNullable<typeof ready.shippingFeeDetail>,
    };
    expect(freightSendBlockReason(incomplete)).toMatch(/chưa có kích thước thùng/);
  });
});
