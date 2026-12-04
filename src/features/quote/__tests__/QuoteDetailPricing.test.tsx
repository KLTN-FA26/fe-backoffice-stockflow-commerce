/**
 * Quote detail (pricing plan 2026-12-03 §2, §4; flow audit round 2 B6): the shipping fee by distance as sent to the
 * customer, with what the quote charges when Sales changed the surcharges, and each CARTON_SURCHARGE fee line read only
 * as "đơn giá/thùng × số thùng · lý do". Nothing for a quote without a shipping fee detail.
 */
import { screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { mockApi, renderScreen } from "@/test/api-screen";

import { QUOTE_ACCEPTED, SKU } from "../__fixtures__/quote-ds02";
import { QuoteFeesTotals } from "../components/detail/QuoteFeesTotals";
import { QuoteShippingFeeDetail } from "../components/pricing/QuoteShippingFeeDetail";
import { quoteDtoSchema } from "../schemas";

afterEach(() => vi.restoreAllMocks());

const QUOTE = quoteDtoSchema.parse({
  ...QUOTE_ACCEPTED,
  fees: [
    ...QUOTE_ACCEPTED.fees,
    {
      id: "3e3f4051-6b7c-4d8e-9f0a-1b2c3d4e5f61",
      kind: "CARTON_SURCHARGE",
      sku: SKU,
      amount: 90_000,
      taxClass: "STANDARD",
      taxRate: 10,
      tax: 9_000,
      reason: "Đóng hai lớp chống ẩm",
      cartonSurchargePerCarton: 1500,
      cartons: 60,
    },
  ],
  shippingFeeDetail: {
    revision: 1,
    sent: true,
    policyVersionNo: 3,
    status: "ROAD",
    km: 25.4,
    bandCode: "B2",
    batches: [{ batchNo: 1, volumeM3: 4.8, dropFee: 300_000, volumeFee: 180_000, fee: 480_000 }],
    distanceFee: 480_000,
    shippingFee: 500_000,
    computedAt: "2099-11-20T03:00:00Z",
  },
});

function renderDetail(quote = QUOTE) {
  mockApi("SALES_STAFF");
  renderScreen(
    <>
      <QuoteFeesTotals quote={quote} />
      <QuoteShippingFeeDetail quote={quote} />
    </>,
    "SALES_STAFF",
  );
}

describe("Chi tiết báo giá: phí vận chuyển theo khoảng cách và phụ phí theo thùng (B6)", () => {
  it("phí như đã gửi khách: km, mốc, đợt, tổng; phí trên báo giá khác thì nói rõ", () => {
    renderDetail();
    const section = screen.getByRole("region", { name: "Phí vận chuyển theo khoảng cách" });
    expect(within(section).getByText(/Như đã gửi khách ở bản 1/)).toBeVisible();
    expect(within(section).getByText("25,4 km")).toBeVisible();
    expect(within(section).getByText("Bảng phí phiên bản 3")).toBeVisible();
    expect(within(section).getByRole("row", { name: /Đợt 1/ })).toHaveTextContent("480.000");
    expect(within(section).getByText("Phí vận chuyển trên báo giá").nextSibling).toHaveTextContent(
      "500.000",
    );
    expect(
      within(section).getByText(
        "Phí trên báo giá khác phí tính theo khoảng cách (Sale đã chỉnh phụ phí).",
      ),
    ).toBeVisible();
  });

  it("dòng phụ phí theo thùng chỉ đọc: đơn giá/thùng × số thùng · lý do", () => {
    renderDetail();
    expect(screen.getByText(/Phụ phí theo thùng/)).toBeVisible();
    expect(screen.getByText(/^1\.500\s₫\/thùng × 60 thùng · Đóng hai lớp chống ẩm$/)).toBeVisible();
  });

  it("báo giá không có shippingFeeDetail: không có mục phí theo khoảng cách", () => {
    renderDetail(quoteDtoSchema.parse(QUOTE_ACCEPTED));
    expect(screen.queryByRole("region", { name: "Phí vận chuyển theo khoảng cách" })).toBeNull();
  });
});
