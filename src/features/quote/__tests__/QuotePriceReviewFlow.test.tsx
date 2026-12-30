/**
 * The price review as a piece of someone's day: whoever decides reads the prices first, right under the button; once the
 * decision is taken on the page, its result comes with the next quote waiting. Everyone else, and every other moment,
 * keeps the usual page.
 */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { bePage, mockApi, renderScreen } from "@/test/api-screen";

import { QuoteDetail } from "..";
import { DEAL_READY } from "../__fixtures__/quote-deal";
import {
  CUSTOMER,
  CUSTOMER_ID,
  QUOTE_ACCEPTED,
  QUOTE_ID,
  QUOTE_ROW,
  SKU,
} from "../__fixtures__/quote-ds02";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

afterEach(() => vi.restoreAllMocks());

const detailUrl = `/quotes/${QUOTE_ID}`;
const SALES = "a1a1a1a1-0000-4000-8000-000000000005";
const LINES = [
  {
    lineNo: 1,
    sku: SKU,
    cartons: 60,
    needsApproval: true,
    tiers: [
      {
        minQuantity: 20,
        unitPrice: 1000,
        floorUnitPrice: 1045,
        suggestedUnitPrice: 1235,
        costValidUntil: "2099-12-31",
        verdict: "BELOW_FLOOR",
        needsApproval: true,
      },
    ],
  },
];
const PENDING = {
  ...QUOTE_ACCEPTED,
  ...DEAL_READY,
  status: "DRAFT",
  accepted: undefined,
  sentAt: undefined,
  respondedAt: undefined,
  priceCheck: { needsApproval: true, lines: LINES },
  priceReviewPending: true,
  priceReview: {
    id: "b0b0b0b0-0000-4000-8000-000000000001",
    revision: 1,
    outcome: "PENDING",
    submittedAt: "2099-11-12T05:00:00Z",
    submittedBy: SALES,
    submittedByName: "Trần Văn Sales",
    lines: LINES,
  },
};
const APPROVED = {
  ...PENDING,
  status: "SENT",
  version: 3,
  priceReviewPending: false,
  priceReview: {
    ...PENDING.priceReview,
    outcome: "APPROVED",
    decidedAt: "2099-11-12T08:00:00Z",
    decidedByName: "Lê Quản Lý",
  },
};
const NEXT = { ...QUOTE_ROW, id: "q-next", quoteNumber: "QT-20991113-000009" };

/** The page over a quote that the approval turns into `APPROVED`; `queue` is what still waits. */
function renderPage(
  role: "SALES_STAFF" | "SALES_MANAGER",
  quote: unknown = PENDING,
  queue: unknown[] = [],
) {
  let current = quote;
  const api = mockApi(role, {
    get: {
      [detailUrl]: () => current,
      [`${detailUrl}/price-review/margins`]: () => ({
        quoteId: QUOTE_ID,
        reviewId: PENDING.priceReview.id,
        revision: 1,
        outcome: "PENDING",
        figuresAt: "NOW",
        ready: true,
        belowCost: false,
        lines: [],
        plateFees: [],
      }),
      [`/customers/${CUSTOMER_ID}`]: () => CUSTOMER,
      "/quotes": () => bePage(queue),
    },
    post: {
      [`${detailUrl}/price-approval`]: () => {
        current = APPROVED;
        return APPROVED;
      },
    },
  });
  renderScreen(<QuoteDetail id={QUOTE_ID} />, role);
  const queueReads = () => api.get.mock.calls.filter(([url]) => url === "/quotes").length;
  return { queueReads };
}

async function approve() {
  await userEvent.click(await screen.findByRole("button", { name: /Duyệt giá/ }));
  const dialog = await screen.findByRole("dialog");
  const confirm = within(dialog).getByRole("button", { name: "Duyệt giá" });
  await waitFor(() => expect(confirm).toBeEnabled());
  await userEvent.click(confirm);
}

const follows = (first: Element, second: Element) =>
  !!(first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING);

describe("where the prices stand on the page", () => {
  it("the one who decides reads them before the quote's profile", async () => {
    renderPage("SALES_MANAGER");
    const facts = await screen.findByLabelText("Lượt gửi duyệt");
    expect(follows(facts, screen.getByRole("region", { name: "Hồ sơ báo giá" }))).toBe(true);
  });

  it("Sales keep the usual page: profile, lines, then the prices", async () => {
    renderPage("SALES_STAFF");
    const facts = await screen.findByLabelText("Lượt gửi duyệt");
    expect(follows(screen.getByRole("region", { name: "Hồ sơ báo giá" }), facts)).toBe(true);
    expect(follows(screen.getByRole("region", { name: /^Dòng báo giá/ }), facts)).toBe(true);
  });
});

describe("after the decision", () => {
  it("says the result and opens the next quote waiting; the queue is read only then", async () => {
    const { queueReads } = renderPage("SALES_MANAGER", PENDING, [NEXT]);
    await screen.findByLabelText("Lượt gửi duyệt");
    expect(queueReads()).toBe(0);
    await approve();
    const next = await screen.findByRole("link", { name: /Kế tiếp: QT-20991113-000009/ });
    expect(next).toHaveAttribute("href", "/admin/quotes/q-next");
    expect(screen.getByText(/Giá đã được Lê Quản Lý duyệt lúc/)).toBeVisible();
  });

  it("the last one of the queue: says that none is left", async () => {
    renderPage("SALES_MANAGER");
    await approve();
    expect(await screen.findByText("Hết báo giá chờ duyệt.")).toBeVisible();
  });

  it("a quote approved long ago has no way on to a queue and reads none", async () => {
    const { queueReads } = renderPage("SALES_MANAGER", APPROVED, [NEXT]);
    const strip = await screen.findByText(/Giá đã được Lê Quản Lý duyệt lúc/);
    expect(strip).toBeVisible();
    // The approval sent it: the strip also says whose move it is now, and until when.
    expect(strip).toHaveTextContent(/Chờ khách phản hồi trong chat, đến hết/);
    expect(screen.queryByText(/Kế tiếp/)).not.toBeInTheDocument();
    expect(queueReads()).toBe(0);
  });

  const NOTED = {
    ...APPROVED,
    priceReview: { ...APPROVED.priceReview, note: "Khách lớn, giữ giá" },
  };

  it.each([
    ["the customer accepted", { status: "ACCEPTED" }, /Khách đã chấp nhận/],
    ["it was cancelled", { status: "CANCELLED", cancellationReason: "Khách đổi ý" }, /Khách đổi ý/],
    ["it ran out", { status: "EXPIRED" }, /Báo giá hết hiệu lực/],
  ])(
    "%s: the strip says that; who approved, and the note, stay with the prices",
    async (_, over, says) => {
      renderPage("SALES_STAFF", { ...NOTED, ...over });
      expect(await screen.findByText(says)).toBeVisible();
      expect(screen.queryByText(/Giá đã được Lê Quản Lý duyệt lúc/)).toBeNull();
      expect(screen.getByLabelText("Lượt gửi duyệt")).toHaveTextContent("Lê Quản Lý");
      expect(screen.getByText("Khách lớn, giữ giá")).toBeVisible();
    },
  );
});
