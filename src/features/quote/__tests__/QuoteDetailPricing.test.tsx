/**
 * Fees of a quote being read (pricing plan 2026-12-03 §4; owner decisions 18/12 and 30/12/2026): a CARTON_SURCHARGE fee is
 * a row under its product - cartons × amount per carton, its reason, what it comes to; a SHIPPING_FEE of an old quote is
 * still shown, one item after the products (no freight section any more).
 */
import { screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { mockApi, renderScreen } from "@/test/api-screen";

import { QUOTE_ACCEPTED, SKU } from "../__fixtures__/quote-ds02";
import { QuoteItemsTable } from "../components/sheet/QuoteItemsTable";
import { quoteDtoSchema } from "../schemas";

afterEach(() => vi.restoreAllMocks());

const fee = (kind: string, amount: number, over: Record<string, unknown> = {}) => ({
  id: crypto.randomUUID(),
  kind,
  sku: null,
  amount,
  taxClass: "STANDARD",
  taxRate: 10,
  tax: amount / 10,
  ...over,
});

const QUOTE = quoteDtoSchema.parse({
  ...QUOTE_ACCEPTED,
  fees: [
    ...QUOTE_ACCEPTED.fees,
    fee("CARTON_SURCHARGE", 90_000, {
      sku: SKU,
      reason: "Đóng hai lớp chống ẩm",
      cartonSurchargePerCarton: 1500,
      cartons: 60,
    }),
    fee("SHIPPING_FEE", 500_000),
  ],
});

function renderItems(quote = QUOTE) {
  mockApi("SALES_STAFF");
  renderScreen(<QuoteItemsTable quote={quote} />, "SALES_STAFF");
  return within(screen.getByRole("table"));
}

describe("Chi tiết báo giá: phí nằm ngay dưới sản phẩm", () => {
  it("dòng phụ phí chỉ đọc: số thùng × đơn giá/thùng = thành tiền, lý do dưới tên", () => {
    const row = renderItems()
      .getByText(/^Phụ phí/)
      .closest("tr");
    expect(row).toHaveTextContent("Đóng hai lớp chống ẩm");
    expect(row?.textContent?.replace(/\s/g, " ")).toContain("60 thùng1.500 ₫10%9.000 ₫90.000 ₫");
    // Same group as its goods: the SKU is not said again
    expect(row?.closest("tbody")).toHaveTextContent(SKU);
    expect(row).not.toHaveTextContent(SKU);
  });

  it("báo giá cũ có phí vận chuyển: vẫn là một dòng phí thường, không có mục vận chuyển", () => {
    const row = renderItems().getByText("Phí vận chuyển").closest("tr");
    expect(row).toHaveTextContent("1 khoản");
    expect(row).toHaveTextContent("500.000");
    expect(row?.closest("tbody")).not.toHaveTextContent(SKU);
    expect(screen.queryByRole("region", { name: "Phí vận chuyển theo khoảng cách" })).toBeNull();
  });
});
