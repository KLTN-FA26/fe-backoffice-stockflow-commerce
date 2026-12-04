import { bePage, mockApi, renderScreen } from "@/test/api-screen";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "@/lib/api/error";

import { QUOTE_DRAFT_PLATE_UNPRICED } from "../__fixtures__/quote-ds02";
import { MergeAskNotices } from "../components/amendment/MergeAskNotices";
import { QuoteMergeError } from "../components/amendment/QuoteMergeError";
import { quoteDtoSchema } from "../schemas";

import "@/test/jsdom-popover";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

afterEach(() => vi.restoreAllMocks());

const ask = {
  requestId: "request",
  baseQuoteId: "base",
  baseQuoteNumber: "QT-1",
  baseQuoteVersion: 17,
  requestedAt: "2026-12-04T00:00:00Z",
  lines: [{ designName: "Logo", cartons: 3 }],
};

function show(role: "SALES_STAFF" | "WAREHOUSE_STAFF" = "SALES_STAFF") {
  const spies = mockApi(role, {
    get: {
      "/design-project-quote-requests": () =>
        bePage([{ id: ask.requestId, lines: [{ designStatus: "APPROVED" }] }]),
    },
    post: {
      "/quotes/base/merge-asks/request/absorption": () => QUOTE_DRAFT_PLATE_UNPRICED,
      "/quotes/base/merge-asks/request/decline": () => QUOTE_DRAFT_PLATE_UNPRICED,
    },
  });
  const quote = quoteDtoSchema.parse({
    ...QUOTE_DRAFT_PLATE_UNPRICED,
    baseQuotePendingMergeAsks: [ask],
    pendingMergeAsks: [],
  });
  renderScreen(<MergeAskNotices quote={quote} />, role);
  return spies;
}

describe("base merge asks shown on supplement", () => {
  it("absorption sends the BASE identity and version", async () => {
    const api = show();
    await userEvent.click(await screen.findByRole("button", { name: "Thêm vào báo giá" }));
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith("/quotes/base/merge-asks/request/absorption", {
        version: 17,
      }),
    );
  });
  it("readers without quote update permission see asks without actions", async () => {
    show("WAREHOUSE_STAFF");
    expect(await screen.findByText(/Logo \(3 thùng\)/)).toBeVisible();
    expect(screen.queryByRole("button", { name: "Thêm vào báo giá" })).not.toBeInTheDocument();
  });
  it("declines the ask on the base quote with the Sales reason", async () => {
    const api = show();
    await userEvent.click(await screen.findByRole("button", { name: "Từ chối" }));
    const dialog = await screen.findByRole("dialog");
    await userEvent.type(within(dialog).getByRole("textbox"), "Khách cần đơn riêng");
    await userEvent.click(within(dialog).getByRole("button", { name: "Từ chối yêu cầu" }));
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith("/quotes/base/merge-asks/request/decline", {
        reason: "Khách cần đơn riêng",
      }),
    );
  });
  it("a send conflict names and links to the base quote instead of the supplement", () => {
    mockApi("SALES_STAFF", {});
    const error = new ApiError(
      409,
      "QUOTE_MERGE_ASK_PENDING",
      "Conflict",
      undefined,
      undefined,
      undefined,
      undefined,
      { baseQuoteId: "base", baseQuoteNumber: "QT-1" },
    );
    renderScreen(<QuoteMergeError error={error} quoteId="supplement" />, "SALES_STAFF");
    expect(screen.getByText(/Báo giá gốc QT-1/)).toBeVisible();
    expect(screen.getByRole("link", { name: "Xem yêu cầu gộp" })).toHaveAttribute(
      "href",
      "/admin/quotes/base#merge-asks",
    );
  });
  it("asks waiting on the quote itself keep BE's sentence and link to its own asks", () => {
    mockApi("SALES_STAFF", {});
    const error = new ApiError(
      409,
      "QUOTE_MERGE_ASK_PENDING",
      "Báo giá QT-9 đang có yêu cầu gộp của khách chờ xử lý.",
      undefined,
      undefined,
      undefined,
      undefined,
      { pendingMergeAsks: 1 },
    );
    renderScreen(<QuoteMergeError error={error} quoteId="own" />, "SALES_STAFF");
    expect(screen.getByText(/Báo giá QT-9 đang có yêu cầu gộp/)).toBeVisible();
    expect(screen.queryByText(/Báo giá gốc/)).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Xem yêu cầu gộp" })).toHaveAttribute(
      "href",
      "/admin/quotes/own#merge-asks",
    );
  });
});
