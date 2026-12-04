/**
 * Owner decision 2026-12-04 (Q7; BE `pendingMergeAskCount`, 409 `QUOTE_MERGE_ASK_PENDING`): while a customer merge ask
 * waits, the quote is not sent and the Sales Manager does not approve its prices — the buttons are off with the reason,
 * and the strip leads to the ask (this page's, or the base quote's for a supplement). The price review list marks it.
 */
import { screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { bePage, mockApi, renderScreen } from "@/test/api-screen";

import { QuoteDetail, QuoteList } from "..";
import {
  CUSTOMER,
  CUSTOMER_ID,
  QUOTE_ACCEPTED,
  QUOTE_ID,
  QUOTE_ROW,
  SKU,
} from "../__fixtures__/quote-ds02";
import { FREIGHT_READY } from "../__fixtures__/quote-freight";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

afterEach(() => vi.restoreAllMocks());

const detailUrl = `/quotes/${QUOTE_ID}`;
const BASE_ID = "6f3b5c1e-2d4a-4b8f-9c0d-1e2f3a4b5c6d";
const REASON = "Khách đang xin gộp thêm hàng vào báo giá này — trả lời yêu cầu gộp trước";
const ASK = {
  requestId: "f2000000-0000-4000-8000-000000000009",
  requestedAt: "2099-11-12T05:00:00Z",
  lines: [{ designName: "Mặt chính", customerSku: SKU, cartons: 20 }],
};

const DRAFT = {
  ...QUOTE_ACCEPTED,
  ...FREIGHT_READY,
  status: "DRAFT",
  accepted: undefined,
  sentAt: undefined,
  respondedAt: undefined,
  priceReviewPending: false,
  priceCheck: { thresholdPercent: 10, needsApproval: false, lines: [] },
};
const PENDING = {
  ...DRAFT,
  priceReviewPending: true,
  priceReview: {
    id: "b0b0b0b0-0000-4000-8000-000000000001",
    revision: 1,
    outcome: "PENDING",
    thresholdPercent: 10,
    submittedAt: "2099-11-12T05:00:00Z",
    submittedBy: "a1a1a1a1-0000-4000-8000-000000000005",
    submittedByName: "Trần Văn Sales",
    lines: [],
  },
};

function renderDetail(role: "SALES_STAFF" | "SALES_MANAGER", quote: unknown) {
  mockApi(role, {
    get: { [detailUrl]: () => quote, [`/customers/${CUSTOMER_ID}`]: () => CUSTOMER },
  });
  renderScreen(<QuoteDetail id={QUOTE_ID} />, role);
}

describe("Q7: yêu cầu gộp chờ chặn gửi và duyệt giá", () => {
  it("Quản lý KD: Duyệt giá tắt kèm lý do; dải thông báo dẫn tới yêu cầu gộp trên trang", async () => {
    renderDetail("SALES_MANAGER", { ...PENDING, pendingMergeAsks: [ASK], pendingMergeAskCount: 1 });
    const approve = await screen.findByRole("button", { name: /Duyệt giá/ });
    expect(approve).toBeDisabled();
    expect(approve).toHaveAttribute("title", REASON);
    expect(screen.getByText(REASON)).toBeVisible();
    expect(screen.getByRole("link", { name: "Xem yêu cầu gộp" })).toHaveAttribute(
      "href",
      "#merge-asks",
    );
    expect(document.getElementById("merge-asks")).not.toBeNull();
  });

  it("báo giá bổ sung: yêu cầu gộp nằm trên báo giá gốc → Gửi tắt, link tới yêu cầu trên báo giá gốc", async () => {
    renderDetail("SALES_STAFF", {
      ...DRAFT,
      pendingMergeAskCount: 1,
      supplement: { kind: "SUPPLEMENT", baseQuoteId: BASE_ID, baseQuoteNumber: "QT-20261119-0001" },
    });
    const link = await screen.findByRole("link", { name: "Yêu cầu gộp trên QT-20261119-0001" });
    expect(link.getAttribute("href")).toMatch(new RegExp(`${BASE_ID}#merge-asks$`));
    const send = screen.getByRole("button", { name: /Gửi/ });
    expect(send).toBeDisabled();
    expect(send).toHaveAttribute("title", REASON);
  });

  it("không có yêu cầu gộp chờ → không chặn", async () => {
    renderDetail("SALES_MANAGER", PENDING);
    await waitFor(() => expect(screen.getByRole("button", { name: /Duyệt giá/ })).toBeEnabled());
    expect(screen.queryByText(REASON)).toBeNull();
  });

  it("danh sách: nháp có yêu cầu gộp chờ có nhãn", async () => {
    mockApi("SALES_MANAGER", {
      get: {
        "/quotes": () =>
          bePage([
            { ...QUOTE_ROW, status: "DRAFT", priceReviewPending: true, pendingMergeAskCount: 2 },
          ]),
        [`/customers/${CUSTOMER_ID}`]: () => CUSTOMER,
      },
    });
    renderScreen(<QuoteList />, "SALES_MANAGER");
    const [badge] = await screen.findAllByText("2 yêu cầu gộp chờ");
    expect(badge).toBeVisible();
  });
});
