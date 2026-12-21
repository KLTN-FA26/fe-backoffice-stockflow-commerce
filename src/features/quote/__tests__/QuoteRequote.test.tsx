/**
 * "Báo giá lại" on the quote detail (B3.1, BR-Q23; HOP-DONG-API 18/12 §2.4, §6.8): offered on an ACCEPTED / CONVERTED
 * quote to holders of `sales-pricing-requests:CREATE`; it opens the pricing request create screen prefilled from the
 * quote (no quote is drawn at the last price any more). The new draft's header names its source (`requotedFrom`) with a
 * link back.
 */
import { screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ADMIN_ROUTES } from "@/constants";
import { mockApi, renderScreen } from "@/test/api-screen";
import "@/test/jsdom-popover";

import { QuoteDetail } from "..";
import {
  CUSTOMER,
  CUSTOMER_ID,
  ORDER_ID,
  QUOTE_ACCEPTED,
  QUOTE_DRAFT_PLATE_UNPRICED,
  QUOTE_ID,
} from "../__fixtures__/quote-ds02";

import type { TestRole } from "@/test/api-screen";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

afterEach(() => {
  vi.restoreAllMocks();
});

const detailUrl = `/quotes/${QUOTE_ID}`;
const NEW_ID = "7a000000-0000-4000-8000-000000000001";
const NEW_DRAFT = {
  ...QUOTE_DRAFT_PLATE_UNPRICED,
  id: NEW_ID,
  quoteNumber: "QT-20261218-0001",
  requotedFrom: { quoteId: QUOTE_ID },
};

function renderDetail(
  quote: object,
  role: TestRole = "SALES_STAFF",
  get: Record<string, () => unknown> = {},
) {
  mockApi(role, {
    get: {
      [detailUrl]: () => quote,
      [`/customers/${CUSTOMER_ID}`]: () => CUSTOMER,
      ...get,
    },
  });
  renderScreen(<QuoteDetail id={(quote as { id: string }).id} />, role);
}

const requoteLink = () => screen.findByRole("link", { name: "Báo giá lại" });

describe("Báo giá lại — when it is offered", () => {
  it("ACCEPTED quote, Sales Staff: a link to the pricing request create screen, prefilled from the quote", async () => {
    renderDetail(QUOTE_ACCEPTED);
    expect(await requoteLink()).toHaveAttribute(
      "href",
      ADMIN_ROUTES.pricingRequests.create({ fromQuoteId: QUOTE_ID }),
    );
  });

  it("DRAFT quote: not offered", async () => {
    renderDetail(QUOTE_DRAFT_PLATE_UNPRICED);
    await screen.findByText("QT-20261120-9001");
    expect(screen.queryByRole("link", { name: "Báo giá lại" })).not.toBeInTheDocument();
  });

  it("legacy accepted quote: not offered", async () => {
    renderDetail({ ...QUOTE_ACCEPTED, legacy: true });
    await screen.findByText("QT-20261120-9001");
    expect(screen.queryByRole("link", { name: "Báo giá lại" })).not.toBeInTheDocument();
  });

  it("Order Coordinator (no sales-pricing-requests:CREATE): not offered", async () => {
    renderDetail(QUOTE_ACCEPTED, "ORDER_COORDINATOR");
    await screen.findByText("QT-20261120-9001");
    expect(screen.queryByRole("link", { name: "Báo giá lại" })).not.toBeInTheDocument();
  });
});

describe("Báo giá lại từ … on the new draft's header", () => {
  it("from a quote: its number, linked to it", async () => {
    renderDetail(NEW_DRAFT, "SALES_STAFF", {
      [detailUrl]: () => QUOTE_ACCEPTED,
      [`/quotes/${NEW_ID}`]: () => NEW_DRAFT,
    });
    const link = await screen.findByRole("link", { name: "QT-20261120-9001" });
    expect(link).toHaveAttribute("href", `/admin/quotes/${QUOTE_ID}`);
    expect(screen.getByText("Báo giá lại từ")).toBeVisible();
  });

  it("from an order: the order number read from GET /orders/{id}, linked to the order", async () => {
    const fromOrder = { ...NEW_DRAFT, requotedFrom: { orderId: ORDER_ID } };
    renderDetail(fromOrder, "SALES_STAFF", {
      [`/quotes/${NEW_ID}`]: () => fromOrder,
      [`/orders/${ORDER_ID}`]: () => ({ orderNumber: "SO-20261201-000001" }),
    });
    const link = await screen.findByRole("link", { name: "SO-20261201-000001" });
    expect(link).toHaveAttribute("href", `/admin/orders/${ORDER_ID}`);
  });
});
