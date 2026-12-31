/**
 * "Theo đợt giao" (HOP-DONG-API 2026-12-18 §6.7; owner decision 18/12/2026): the cartons of each batch are the pricing
 * request's and the money of each is the BE's indicative figure, tagged "Dự kiến".
 */
import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { QUOTE_FORM_LABELS } from "@/constants/labels-quote-form";
import { renderScreen } from "@/test/api-screen";

import { QUOTE_DRAFT_PLATE_UNPRICED } from "../__fixtures__/quote-ds02";
import { DEAL_READY } from "../__fixtures__/quote-deal";
import { QuoteBatchAmounts } from "../components/detail/QuoteBatchAmounts";
import { quoteDtoSchema } from "../schemas";

const B = QUOTE_FORM_LABELS.batchPlan;
const quoteWith = (over: Record<string, unknown>) =>
  quoteDtoSchema.parse({ ...QUOTE_DRAFT_PLATE_UNPRICED, ...DEAL_READY, ...over });

const amount = (batchNo: number) => ({
  batchNo,
  deliveryDate: batchNo === 1 ? "2099-12-01" : null,
  cartons: 30,
  units: 30_000,
  goods: 34_500_000,
  surcharge: 0,
  plateFees: batchNo === 1 ? 1_500_000 : 0,
  tax: 2_880_000,
  total: 38_880_000,
  lines: [],
});

describe("QuoteBatchAmounts", () => {
  it("chưa có số tiền: số thùng từng đợt theo các dòng, ghi chú lưu để tính", () => {
    renderScreen(<QuoteBatchAmounts quote={quoteWith({ batchAmounts: [] })} />, "SALES_STAFF");
    const table = screen.getByRole("table", { name: B.caption });
    expect(within(table).getByRole("rowheader", { name: B.batch(1) })).toBeInTheDocument();
    expect(within(table).getByRole("rowheader", { name: B.batch(2) })).toBeInTheDocument();
    expect(within(table).getAllByText("30")).toHaveLength(2);
    expect(screen.getByText(B.indicative)).toBeInTheDocument();
    expect(screen.getByText(B.onSave)).toBeInTheDocument();
  });

  it("BE gửi số tiền dự kiến: tiền hàng, thuế, tổng từng đợt", () => {
    renderScreen(
      <QuoteBatchAmounts quote={quoteWith({ batchAmounts: [amount(1), amount(2)] })} />,
      "SALES_STAFF",
    );
    const row = screen.getByRole("rowheader", { name: B.batch(1) }).closest("tr")!;
    expect(row).toHaveTextContent("01/12/2099");
    expect(row).toHaveTextContent("38.880.000");
    expect(screen.queryByText(B.onSave)).toBeNull();
  });

  it("nháp đang sửa khác lần lưu cuối: giữ số thùng và ngày, tiền chờ lần lưu sau", () => {
    renderScreen(
      <QuoteBatchAmounts
        quote={quoteWith({ batchAmounts: [amount(1), amount(2)] })}
        amountsHold={false}
      />,
      "SALES_STAFF",
    );
    const table = screen.getByRole("table", { name: B.caption });
    expect(within(table).getByText("01/12/2099")).toBeInTheDocument();
    expect(within(table).getAllByText("30")).toHaveLength(2);
    expect(table).not.toHaveTextContent("38.880.000");
    expect(screen.getByText(B.onSave)).toBeInTheDocument();
  });

  it("báo giá không có đợt: không vẽ gì", () => {
    const { container } = renderScreen(
      <QuoteBatchAmounts
        quote={quoteDtoSchema.parse({ ...QUOTE_DRAFT_PLATE_UNPRICED, batchAmounts: [] })}
      />,
      "SALES_STAFF",
    );
    expect(container).toBeEmptyDOMElement();
  });
});
