/**
 * "Báo giá lại" on the quote detail (B3.1, BR-Q23; BE `POST /quotes/requotes`): offered on an ACCEPTED / CONVERTED quote
 * to holders of `sales-quotes:CREATE`; the body is the one the BE takes; the result opens the new draft and toasts the
 * cost requests opened and the lines below the floor; a 409 REQUOTE_SOURCE_INVALID shows the BE's reason. The new
 * draft's header names its source (`requotedFrom`) with a link back.
 */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { toast } from "@/components/shared/Toast";
import { apiError, mockApi, renderScreen } from "@/test/api-screen";
import "@/test/jsdom-popover";

import { QuoteDetail } from "..";
import {
  CUSTOMER,
  CUSTOMER_ID,
  ORDER_ID,
  QUOTE_ACCEPTED,
  QUOTE_DRAFT_PLATE_UNPRICED,
  QUOTE_ID,
  SKU,
} from "../__fixtures__/quote-ds02";

import type { TestRole } from "@/test/api-screen";

const push = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

afterEach(() => {
  vi.restoreAllMocks();
  push.mockReset();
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
  requote: (params: unknown, body?: unknown) => unknown = () => ({ quote: NEW_DRAFT }),
  role: TestRole = "SALES_STAFF",
  get: Record<string, () => unknown> = {},
) {
  const api = mockApi(role, {
    get: {
      [detailUrl]: () => quote,
      [`/customers/${CUSTOMER_ID}`]: () => CUSTOMER,
      [`${detailUrl}/shipping-estimates`]: () => ({ sent: [] }),
      ...get,
    },
    post: { "/quotes/requotes": requote },
  });
  renderScreen(<QuoteDetail id={(quote as { id: string }).id} />, role);
  return api;
}

const requoteButton = () => screen.findByRole("button", { name: "Báo giá lại" });

describe("Báo giá lại — when it is offered", () => {
  it("ACCEPTED quote, Sales Staff: offered", async () => {
    renderDetail(QUOTE_ACCEPTED);
    expect(await requoteButton()).toBeEnabled();
  });

  it("DRAFT quote: not offered (BE refuses NOT_ACCEPTED)", async () => {
    renderDetail(QUOTE_DRAFT_PLATE_UNPRICED);
    await screen.findByText("QT-20261120-9001");
    expect(screen.queryByRole("button", { name: "Báo giá lại" })).not.toBeInTheDocument();
  });

  it("legacy accepted quote: not offered (BE refuses SKU_INACTIVE)", async () => {
    renderDetail({ ...QUOTE_ACCEPTED, legacy: true });
    await screen.findByText("QT-20261120-9001");
    expect(screen.queryByRole("button", { name: "Báo giá lại" })).not.toBeInTheDocument();
  });

  it("Sales Manager (no sales-quotes:CREATE): not offered", async () => {
    renderDetail(QUOTE_ACCEPTED, undefined, "SALES_MANAGER");
    await screen.findByText("QT-20261120-9001");
    expect(screen.queryByRole("button", { name: "Báo giá lại" })).not.toBeInTheDocument();
  });
});

describe("Báo giá lại — the call and its result", () => {
  it("sends the BE body, opens the new draft and toasts the cost requests and the lines below the floor", async () => {
    const success = vi.spyOn(toast, "success");
    const warning = vi.spyOn(toast, "warning");
    const api = renderDetail(QUOTE_ACCEPTED, () => ({
      quote: NEW_DRAFT,
      openedCostRequests: [
        {
          id: "c1000000-0000-4000-8000-000000000001",
          sku: SKU,
          cartons: [20, 50],
          dueAt: "2026-12-19T03:00:00Z",
          status: "OPEN",
        },
      ],
      belowFloorLines: [
        {
          lineNo: 2,
          sku: "LY-HE",
          cartons: 30,
          unitPrice: 900,
          floorUnitPrice: 950,
          suggestedUnitPrice: 1100,
        },
      ],
      replayed: false,
    }));
    await userEvent.click(await requoteButton());
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("Báo giá lại từ QT-20261120-9001")).toBeVisible();
    await userEvent.click(within(dialog).getByRole("button", { name: "Lập nháp" }));

    await waitFor(() => expect(push).toHaveBeenCalledWith(`/admin/quotes/${NEW_ID}`));
    const body = api.post.mock.calls.find(([url]) => url === "/quotes/requotes")?.[1] as Record<
      string,
      unknown
    >;
    expect(body).toEqual({
      fromQuoteId: QUOTE_ID,
      requestId: expect.stringMatching(/^[0-9a-f-]{36}$/),
      customerId: CUSTOMER_ID,
    });
    expect(success).toHaveBeenCalledWith("Đã lập QT-20261218-0001");
    expect(warning).toHaveBeenCalledWith("1 SKU chờ giá vốn", `${SKU} (20, 50 thùng)`, undefined);
    expect(warning).toHaveBeenCalledWith(
      "1 dòng dưới giá sàn",
      expect.stringMatching(/^Dòng 2 LY-HE: 900\s₫ < sàn 950\s₫$/),
    );
  });

  it("a replayed request id: 'Đã mở lại', nothing else announced", async () => {
    const success = vi.spyOn(toast, "success");
    const warning = vi.spyOn(toast, "warning");
    renderDetail(QUOTE_ACCEPTED, () => ({ quote: NEW_DRAFT, replayed: true }));
    await userEvent.click(await requoteButton());
    await userEvent.click(
      within(await screen.findByRole("dialog")).getByRole("button", { name: "Lập nháp" }),
    );
    await waitFor(() => expect(success).toHaveBeenCalledWith("Đã mở lại QT-20261218-0001"));
    expect(warning).not.toHaveBeenCalled();
  });

  it("409 REQUOTE_SOURCE_INVALID SKU_INACTIVE: the BE's reason and SKUs in the dialog, no navigation", async () => {
    renderDetail(QUOTE_ACCEPTED, () => {
      throw apiError(409, "REQUOTE_SOURCE_INVALID", undefined, "SKU(s) no longer sold: LY-HE", {
        reason: "SKU_INACTIVE",
        skus: ["LY-HE"],
      });
    });
    await userEvent.click(await requoteButton());
    const dialog = await screen.findByRole("dialog");
    await userEvent.click(within(dialog).getByRole("button", { name: "Lập nháp" }));
    expect(
      await within(dialog).findByText("Không báo giá lại được: SKU ngừng (LY-HE)"),
    ).toBeVisible();
    // The BE's English message is never shown.
    expect(screen.queryByText(/no longer sold/)).not.toBeInTheDocument();
    expect(push).not.toHaveBeenCalled();
  });

  it("409 OTHER_CUSTOMER: 'Khách khác'", async () => {
    renderDetail(QUOTE_ACCEPTED, () => {
      throw apiError(409, "REQUOTE_SOURCE_INVALID", undefined, "x", { reason: "OTHER_CUSTOMER" });
    });
    await userEvent.click(await requoteButton());
    const dialog = await screen.findByRole("dialog");
    await userEvent.click(within(dialog).getByRole("button", { name: "Lập nháp" }));
    expect(await within(dialog).findByText("Không báo giá lại được: Khách khác")).toBeVisible();
  });
});

describe("Báo giá lại từ … on the new draft's header", () => {
  it("from a quote: its number, linked to it", async () => {
    renderDetail(NEW_DRAFT, undefined, "SALES_STAFF", {
      [detailUrl]: () => QUOTE_ACCEPTED,
      [`/quotes/${NEW_ID}`]: () => NEW_DRAFT,
      [`/quotes/${NEW_ID}/shipping-estimates`]: () => ({ sent: [] }),
    });
    const link = await screen.findByRole("link", { name: "QT-20261120-9001" });
    expect(link).toHaveAttribute("href", `/admin/quotes/${QUOTE_ID}`);
    expect(screen.getByText("Báo giá lại từ")).toBeVisible();
  });

  it("from an order: the order number read from GET /orders/{id}, linked to the order", async () => {
    const fromOrder = { ...NEW_DRAFT, requotedFrom: { orderId: ORDER_ID } };
    renderDetail(fromOrder, undefined, "SALES_STAFF", {
      [`/quotes/${NEW_ID}`]: () => fromOrder,
      [`/quotes/${NEW_ID}/shipping-estimates`]: () => ({ sent: [] }),
      [`/orders/${ORDER_ID}`]: () => ({ orderNumber: "SO-20261201-000001" }),
    });
    const link = await screen.findByRole("link", { name: "SO-20261201-000001" });
    expect(link).toHaveAttribute("href", `/admin/orders/${ORDER_ID}`);
  });
});
