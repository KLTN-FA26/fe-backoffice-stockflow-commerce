/**
 * Flow audit 2026-12-03 §6: the supplementary quote's pure parts — roles while editing (mirror of BE
 * `SupplementRules.changes`), a removed line restored, the before → after table, and the save body's amendment fields.
 */
import { describe, expect, it } from "vitest";

import { ApiError } from "@/lib/api/error";

import { QUOTE_DRAFT_PLATE_UNPRICED, SKU } from "./__fixtures__/quote-ds02";
import { toQuoteBody, toQuoteFormValues } from "./form-body";
import { quoteFormSchema } from "./form-schemas";
import { quoteErrorMessage } from "./errors";
import { quoteDtoSchema } from "./schemas";
import { formLineRole, orderLinesBefore, restoredLine } from "./supplement-form";
import { isSupplementQuote, mergeAbsorbBlocker, supplementSummary } from "./supplement-selectors";

const ORDER_LINE = "a0000000-0000-4000-8000-000000000001";
const REMOVED_LINE = "a0000000-0000-4000-8000-000000000002";
const LINE_ID = QUOTE_DRAFT_PLATE_UNPRICED.lines[0].id;

const SUPPLEMENT = quoteDtoSchema.parse({
  ...QUOTE_DRAFT_PLATE_UNPRICED,
  quoteNumber: "QT-20261119-0001-BS2",
  lines: [{ ...QUOTE_DRAFT_PLATE_UNPRICED.lines[0], cartons: 80 }],
  supplement: {
    kind: "SUPPLEMENT",
    baseQuoteNumber: "QT-20261119-0001",
    baseQuoteId: "6f3b5c1e-0000-4b8f-9c0d-000000000000",
    supplementNo: 2,
    lines: [
      {
        lineId: LINE_ID,
        sku: SKU,
        role: "CHANGE",
        orderLineId: ORDER_LINE,
        cartonsBefore: 60,
        unitPriceBefore: 1200,
      },
    ],
    removals: [
      { orderLineId: REMOVED_LINE, sku: "LY-BO", cartonsBefore: 10, unitPriceBefore: 900 },
    ],
    orderTotalBefore: 79_200_000,
  },
});
const BEFORE = { orderLineId: ORDER_LINE, sku: SKU, cartons: 60, unitPrice: 1200 };

describe("formLineRole", () => {
  it.each([
    ["không trỏ dòng đơn → ADD", { cartons: "60" }, "ADD"],
    [
      "cùng số thùng, chưa nhập giá → KEEP",
      { amendsOrderLineId: ORDER_LINE, cartons: "60" },
      "KEEP",
    ],
    ["khác số thùng → CHANGE", { amendsOrderLineId: ORDER_LINE, cartons: "70" }, "CHANGE"],
    [
      "giá thùng ÷ cái/thùng khác giá cũ → CHANGE",
      { amendsOrderLineId: ORDER_LINE, cartons: "60", cartonPrice: "1300000" },
      "CHANGE",
    ],
    [
      "giá thùng ra đúng giá cũ → KEEP",
      { amendsOrderLineId: ORDER_LINE, cartons: "60", cartonPrice: "1200000" },
      "KEEP",
    ],
  ] as const)("%s", (_case, line, role) => {
    expect(formLineRole(line, BEFORE, 1000)).toBe(role);
  });
});

describe("restoredLine", () => {
  it("dòng bỏ được giữ lại như trên đơn: số thùng, giá một thùng, trỏ lại dòng đơn", () => {
    expect(restoredLine(BEFORE, 1000)).toMatchObject({
      sku: SKU,
      cartons: "60",
      cartonPrice: "1200000",
      tiers: [],
      amendsOrderLineId: ORDER_LINE,
    });
  });
  it("chưa biết cái / thùng → một bậc giá một cái", () => {
    expect(restoredLine(BEFORE, null)).toMatchObject({
      cartonPrice: "",
      tiers: [{ minQuantity: "1", unitPrice: "1200" }],
    });
  });
});

describe("supplementSummary / orderLinesBefore", () => {
  it("dòng đổi trước → sau, dòng bỏ cuối bảng, số gốc đọc từ số báo giá", () => {
    expect(isSupplementQuote(SUPPLEMENT)).toBe(true);
    const summary = supplementSummary(SUPPLEMENT);
    expect(summary?.baseQuoteNumber).toBe("QT-20261119-0001");
    expect(
      summary?.rows.map((row) => [row.role, row.sku, row.cartonsBefore, row.cartonsAfter]),
    ).toEqual([
      ["CHANGE", SKU, 60, 80],
      ["REMOVE", "LY-BO", 10, null],
    ]);
    expect([...orderLinesBefore(SUPPLEMENT).keys()]).toEqual([ORDER_LINE, REMOVED_LINE]);
  });
  it("báo giá thường → không có bảng", () => {
    const quote = quoteDtoSchema.parse(QUOTE_DRAFT_PLATE_UNPRICED);
    expect([isSupplementQuote(quote), supplementSummary(quote)]).toEqual([false, null]);
  });
});

describe("form-body — trường của báo giá bổ sung", () => {
  it("đọc báo giá bổ sung vào form: dòng trỏ dòng đơn, dòng bỏ; gửi lại cả hai", () => {
    const values = toQuoteFormValues(SUPPLEMENT);
    expect(values.lines[0]?.amendsOrderLineId).toBe(ORDER_LINE);
    expect(values.removedOrderLineIds).toEqual([REMOVED_LINE]);
    const body = toQuoteBody(
      quoteFormSchema.parse({
        ...values,
        lines: values.lines.map((line) => ({ ...line, shippingSurchargePerCarton: "0" })),
      }),
    );
    expect(body.lines[0]).toMatchObject({ sku: SKU, amendsOrderLineId: ORDER_LINE });
    expect(body.removedOrderLineIds).toEqual([REMOVED_LINE]);
  });
  it("báo giá thường: body không có hai trường đó", () => {
    const values = toQuoteFormValues(quoteDtoSchema.parse(QUOTE_DRAFT_PLATE_UNPRICED));
    const body = toQuoteBody(quoteFormSchema.parse(values));
    expect(body.lines[0]).not.toHaveProperty("amendsOrderLineId");
    expect(body).not.toHaveProperty("removedOrderLineIds");
  });
});

describe("mergeAbsorbBlocker — round 2 BO (c)", () => {
  it.each(["DRAFT", "CHANGES_REQUESTED", "CONVERTED"])("%s nhận yêu cầu gộp", (status) => {
    expect(mergeAbsorbBlocker(status)).toBeNull();
  });
  it("SENT → thu hồi trước; ACCEPTED → tạo đơn trước; trạng thái lạ → câu chung", () => {
    expect(mergeAbsorbBlocker("SENT")).toMatch(/thu hồi báo giá trước/);
    expect(mergeAbsorbBlocker("ACCEPTED")).toMatch(/tạo đơn trước/);
    expect(mergeAbsorbBlocker("SOMETHING_NEW")).toBe("Báo giá này hiện không nhận thêm sản phẩm.");
  });
  it("gửi báo giá khi còn yêu cầu gộp chờ (409 QUOTE_MERGE_ASK_PENDING, BE không kèm câu) → câu tiếng Việt", () => {
    expect(
      quoteErrorMessage(new ApiError(409, "QUOTE_MERGE_ASK_PENDING", "QUOTE_MERGE_ASK_PENDING")),
    ).toMatch(/yêu cầu gộp chờ trên báo giá này/);
  });
});
