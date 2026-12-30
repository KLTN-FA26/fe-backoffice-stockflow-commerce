/**
 * Flow audit 2026-12-03 §6.3: editing a supplementary quote — each line's role (KEEP / CHANGE / ADD), an order line
 * removed (struck through, restorable), and the save body carrying the line by `lineId` and `removedOrderLineIds`
 * (HOP-DONG-API 2026-12-18 §6.2, §6.5: cartons are the pricing request's, so a line's role follows its price).
 */
import { configure, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { QuoteEdit } from "..";
import {
  CUSTOMER,
  CUSTOMER_ID,
  QUOTE_ACCEPTED,
  QUOTE_DRAFT_PLATE_UNPRICED,
  QUOTE_ID,
  SKU,
} from "../__fixtures__/quote-ds02";
import { mockApi, renderScreen } from "@/test/api-screen";

vi.setConfig({ testTimeout: 20_000 });
configure({ asyncUtilTimeout: 3_000 });

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

afterEach(() => vi.restoreAllMocks());

const detailUrl = `/quotes/${QUOTE_ID}`;
const ORDER_LINE = "a0000000-0000-4000-8000-000000000001";
const REMOVED_LINE = "a0000000-0000-4000-8000-000000000002";
const OTHER_SKU = "LY-GIAY-DEMO-12OZ-BO";

const LINE = {
  ...QUOTE_DRAFT_PLATE_UNPRICED.lines[0],
  tiers: [{ minQuantity: 1, unitPrice: 1200 }],
};
const SUPPLEMENT = {
  ...QUOTE_DRAFT_PLATE_UNPRICED,
  lines: [LINE],
  fees: QUOTE_ACCEPTED.fees,
  quoteNumber: "QT-20261119-0001-BS1",
  supplement: {
    kind: "SUPPLEMENT",
    baseQuoteNumber: "QT-20261119-0001",
    baseQuoteId: "6f3b5c1e-0000-4b8f-9c0d-000000000000",
    supplementNo: 1,
    lines: [
      {
        lineId: QUOTE_DRAFT_PLATE_UNPRICED.lines[0].id,
        sku: SKU,
        role: "KEEP",
        orderLineId: ORDER_LINE,
        cartonsBefore: QUOTE_DRAFT_PLATE_UNPRICED.lines[0].cartons,
        unitPriceBefore: 1200,
      },
    ],
    removals: [
      { orderLineId: REMOVED_LINE, sku: OTHER_SKU, cartonsBefore: 10, unitPriceBefore: 900 },
    ],
    orderTotalBefore: 79_200_000,
  },
};

function renderEdit() {
  const api = mockApi("SALES_STAFF", {
    get: {
      [detailUrl]: () => SUPPLEMENT,
      [`/customers/${CUSTOMER_ID}`]: () => CUSTOMER,
    },
    put: { [detailUrl]: () => SUPPLEMENT },
  });
  renderScreen(<QuoteEdit id={QUOTE_ID} />, "SALES_STAFF");
  return api;
}

describe("Form báo giá bổ sung", () => {
  it("dòng giữ mang nhãn 'Giữ', đổi giá thành 'Đổi'; dòng bỏ gạch ngang và giữ lại được", async () => {
    renderEdit();
    const removed = await screen.findByRole("rowgroup", {
      name: "Dòng bỏ khỏi đơn khi khách chấp nhận",
    });
    expect(within(removed).getByText(new RegExp(OTHER_SKU))).toHaveClass("line-through");
    // The role stands with the product it is about; the first column is the line's number only
    const table = screen.getByRole("table", { name: "Các dòng báo giá" });
    expect(within(table).getByText("Giữ nguyên").closest("td")).toHaveTextContent(SKU);
    const price = screen.getByRole("textbox", { name: "Giá / thùng dòng 1" });
    await userEvent.clear(price);
    await userEvent.type(price, "999000");
    expect(await screen.findByText("Đổi")).toBeInTheDocument();
    await userEvent.click(within(removed).getByRole("button", { name: `Giữ lại ${OTHER_SKU}` }));
    await waitFor(() =>
      expect(
        screen.queryByRole("rowgroup", { name: "Dòng bỏ khỏi đơn khi khách chấp nhận" }),
      ).toBeNull(),
    );
  });

  it("Lưu gửi dòng nào tiếp nối dòng đơn nào và dòng đơn bỏ", async () => {
    const api = renderEdit();
    await screen.findByRole("rowgroup", { name: "Dòng bỏ khỏi đơn khi khách chấp nhận" });
    await userEvent.click(screen.getByRole("button", { name: "Lưu báo giá" }));
    await waitFor(() => expect(api.put).toHaveBeenCalled());
    const body = api.put.mock.calls[0]?.[1] as {
      lines: { lineId: string }[];
      removedOrderLineIds?: string[];
    };
    expect(body.lines[0]).toMatchObject({ lineId: LINE.id });
    expect(body.removedOrderLineIds).toEqual([REMOVED_LINE]);
  });
});
