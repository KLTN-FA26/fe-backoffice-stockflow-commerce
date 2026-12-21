/**
 * Quote detail fees (pricing plan 2026-12-03 §4; owner decision 18/12/2026): each CARTON_SURCHARGE fee line is read only
 * as "Phụ phí: đơn giá/thùng × số thùng · lý do"; a SHIPPING_FEE line of an old quote is still shown, as a plain fee row
 * (no freight section any more).
 */
import { screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { mockApi, renderScreen } from "@/test/api-screen";

import { QUOTE_ACCEPTED, SKU } from "../__fixtures__/quote-ds02";
import { QuoteFeesTotals } from "../components/detail/QuoteFeesTotals";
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

function renderFees(quote = QUOTE) {
  mockApi("SALES_STAFF");
  renderScreen(<QuoteFeesTotals quote={quote} />, "SALES_STAFF");
}

describe("Chi tiết báo giá: phí", () => {
  it("dòng phụ phí chỉ đọc: đơn giá/thùng × số thùng · lý do", () => {
    renderFees();
    expect(screen.getByText(/^Phụ phí/)).toBeVisible();
    expect(screen.getByText(/^1\.500\s₫\/thùng × 60 thùng · Đóng hai lớp chống ẩm$/)).toBeVisible();
  });

  it("báo giá cũ có phí vận chuyển: vẫn là một dòng phí thường, không có mục vận chuyển", () => {
    renderFees();
    expect(screen.getByText("Phí vận chuyển").closest("tr")).toHaveTextContent("500.000");
    expect(screen.queryByRole("region", { name: "Phí vận chuyển theo khoảng cách" })).toBeNull();
  });
});
