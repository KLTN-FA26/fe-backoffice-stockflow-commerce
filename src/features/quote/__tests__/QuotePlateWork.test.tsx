/**
 * The plate work on a quote's fee lines (plate price list, contract §3.4): a draft reads the live check, a sent quote the
 * one frozen at its send. The work first, then the money; a SKU charged nothing still says its plates are reused.
 */

import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { quoteDtoSchema } from "../schemas";
import { QUOTE_ACCEPTED, QUOTE_DRAFT_PLATE_UNPRICED, SKU } from "../__fixtures__/quote-ds02";
import { QuoteItemsTable } from "../components/sheet/QuoteItemsTable";

const check = (over: Record<string, unknown> = {}) => ({
  sku: SKU,
  decision: "REQUIRED",
  reason: "FIRST_MAKING",
  floorAmount: 1_500_000,
  prefillAmount: 1_500_000,
  amount: 1_500_000,
  needsApproval: false,
  methodCode: "FLEXO",
  methodName: "In flexo",
  totalPlates: 3,
  makings: [
    {
      plateSetId: "ps-1",
      cause: "NEW_DESIGN",
      plateCount: 3,
      unitPrice: 500_000,
      amount: 1_500_000,
    },
  ],
  ...over,
});
const priceCheck = (plateFees: unknown[], snapshot = false) => ({
  needsApproval: false,
  ready: true,
  snapshot,
  lines: [],
  plateFees,
});
const show = (quote: object) => {
  render(<QuoteItemsTable quote={quoteDtoSchema.parse(quote)} />);
  return within(screen.getByRole("table", { name: "Các dòng báo giá" }));
};

describe("phần việc khuôn trên dòng phí báo giá", () => {
  it("nháp: làm mới mấy bản, giá một bản, cạnh số tiền phí", () => {
    const fees = show({
      ...QUOTE_DRAFT_PLATE_UNPRICED,
      fees: QUOTE_ACCEPTED.fees,
      priceCheck: priceCheck([check()]),
    });
    const row = fees.getByText("Làm mới 3 bản × 500.000 ₫").closest("tr");
    // Under its product, in the same group
    expect(row?.closest("tbody")).toHaveTextContent(SKU);
    expect(row).toHaveTextContent("1.500.000");
    // The amount is the row's own: not said again beside the work
    expect(fees.queryByText(/=/)).toBeNull();
  });

  it("đã gửi: đọc bản chụp, không lý do vẫn nói được việc", () => {
    const fees = show({
      ...QUOTE_ACCEPTED,
      status: "SENT",
      priceCheck: priceCheck(
        [
          check({
            reason: null,
            totalPlates: 4,
            makings: [
              {
                plateSetId: "ps-1",
                cause: "PARTIAL",
                plateCount: 1,
                unitPrice: 500_000,
                amount: 500_000,
              },
              { plateSetId: "ps-2", cause: "REMAKE_EXPIRED", plateCount: 3, amount: 1_000_000 },
            ],
          }),
        ],
        true,
      ),
    });
    expect(fees.getByText("Bù thêm 1/4 bản × 500.000 ₫")).toBeInTheDocument();
    expect(fees.getByText("Làm lại · hết hạn 3 bản · 1.000.000 ₫")).toBeInTheDocument();
  });

  it("dùng lại khuôn: một dòng không thu, dù báo giá không có dòng phí khuôn", () => {
    const fees = show({
      ...QUOTE_ACCEPTED,
      fees: [],
      priceCheck: priceCheck([check({ decision: "REFUSED", reason: "USABLE_SET", makings: [] })]),
    });
    const row = fees.getByText("Dùng lại 3 bản").closest("tr");
    expect(row).toHaveTextContent("Không thu");
  });

  it("chưa có giá: phí chưa nhập và nói số bản còn chờ giá", () => {
    const fees = show({
      ...QUOTE_DRAFT_PLATE_UNPRICED,
      priceCheck: priceCheck([
        check({
          decision: "NOT_READY",
          reason: "PLATE_COST_MISSING",
          amount: null,
          makings: [{ plateSetId: "ps-1", cause: "NEW_DESIGN", plateCount: 3 }],
        }),
      ]),
    });
    expect(fees.getByText("Làm mới 3 bản · Chưa có giá")).toBeInTheDocument();
    expect(fees.getByText("Chưa nhập")).toBeInTheDocument();
  });

  it("không có kiểm phí khuôn (BE cũ, báo giá của khách): chỉ dòng phí", () => {
    const fees = show({ ...QUOTE_ACCEPTED, priceCheck: undefined });
    expect(fees.queryByText(/\d bản/)).not.toBeInTheDocument();
    expect(fees.getByText(SKU)).toBeInTheDocument();
  });
});
