/**
 * The price review of a quote (B2.3, 14 BR-10, BR-Q15; BE `QuoteController.approvePrice / priceReviewMargins /
 * rejectPrice`): the Sales Manager reads cost and margin, Sales never do; approving below cost needs a reason, the
 * manager chooses whether Sales read the note; stale versions and decisions made elsewhere reload the quote.
 */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "@/lib/api/error";
import { bePage, mockApi, renderScreen } from "@/test/api-screen";
import { toast } from "@/components/shared/Toast";

import { QuoteDetail } from "..";
import { CUSTOMER, CUSTOMER_ID, QUOTE_ACCEPTED, QUOTE_ID, SKU } from "../__fixtures__/quote-ds02";
import { DEAL_READY } from "../__fixtures__/quote-deal";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

afterEach(() => vi.restoreAllMocks());

const detailUrl = `/quotes/${QUOTE_ID}`;
const marginsUrl = `${detailUrl}/price-review/margins`;
const SALES = "a1a1a1a1-0000-4000-8000-000000000005";
/** Normalised DOM text (`Intl` puts NBSP before "₫"). */
const text = (value: string) => value.replace(/\s/g, " ");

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

const review = (over: Record<string, unknown> = {}) => ({
  id: "b0b0b0b0-0000-4000-8000-000000000001",
  revision: 1,
  outcome: "PENDING",
  submittedAt: "2026-11-12T05:00:00Z",
  submittedBy: SALES,
  submittedByName: "Trần Văn Sales",
  // Long past: the review is overdue
  dueAt: "2026-11-12T13:00:00Z",
  lines: LINES,
  ...over,
});

const DRAFT = {
  ...QUOTE_ACCEPTED,
  ...DEAL_READY,
  status: "DRAFT",
  accepted: undefined,
  sentAt: undefined,
  respondedAt: undefined,
  priceReviewPending: false,
  priceCheck: { needsApproval: true, lines: LINES },
};
const PENDING = { ...DRAFT, priceReviewPending: true, priceReview: review() };

/** BE `QuotePriceReviewMarginsResponse` of the waiting review: the cost rose since, the break is now below cost. */
const MARGINS = {
  quoteId: QUOTE_ID,
  reviewId: "b0b0b0b0-0000-4000-8000-000000000001",
  revision: 1,
  outcome: "PENDING",
  figuresAt: "NOW",
  ready: true,
  belowCost: true,
  dueAt: "2026-11-12T13:00:00Z",
  lines: [
    {
      lineNo: 1,
      sku: SKU,
      minCartons: 20,
      price: 1000,
      unitCost: 1012,
      floorPrice: 1114,
      suggestedPrice: 1316,
      minMarkupPercent: 10,
      targetMarkupPercent: 30,
      layer: "PRODUCT_TYPE",
      marginOnPrice: -1.2,
      marginAmount: -12,
      zone: "BELOW_COST",
      submittedUnitCost: 950,
      submittedFloorPrice: 1045,
      submittedZone: "BELOW_FLOOR",
    },
  ],
  plateFees: [
    {
      lineNo: 1,
      sku: SKU,
      price: 1_500_000,
      plateCost: 1_800_000,
      zone: "BELOW_FLOOR",
      makings: [
        {
          plateSetId: "c0c0c0c0-0000-4000-8000-000000000001",
          cause: "NEW_DESIGN",
          plateCount: 3,
          unitPrice: 600_000,
          cost: 1_800_000,
        },
        // Corrected by hand: the amount stands, no price per plate
        {
          plateSetId: "c0c0c0c0-0000-4000-8000-000000000002",
          cause: "REMAKE_EXPIRED",
          plateCount: 1,
          cost: 550_000,
        },
      ],
      makingsChanged: true,
    },
  ],
};

type Handler = (params: unknown, body?: unknown) => unknown;

function renderDetail(
  role: "SALES_STAFF" | "SALES_MANAGER",
  quote: unknown,
  {
    margins = () => MARGINS,
    post = {},
  }: { margins?: Handler; post?: Record<string, Handler> } = {},
) {
  const api = mockApi(role, {
    get: {
      [detailUrl]: () => quote,
      [marginsUrl]: margins,
      [`/customers/${CUSTOMER_ID}`]: () => CUSTOMER,
      "/quotes": () => bePage([]),
    },
    post,
  });
  renderScreen(<QuoteDetail id={QUOTE_ID} />, role);
  return api;
}

const marginCalls = (api: ReturnType<typeof mockApi>) =>
  api.get.mock.calls.filter((call) => call[0] === marginsUrl).length;

async function openApprove() {
  await userEvent.click(await screen.findByRole("button", { name: /Duyệt giá/ }));
  return screen.findByRole("dialog");
}

describe("the review panel", () => {
  it("Sales Manager: who asked, the deadline overdue, cost, negative margin, zone, layer, submitted figures, plate fees", async () => {
    renderDetail("SALES_MANAGER", PENDING);
    const facts = await screen.findByLabelText("Lượt gửi duyệt");
    expect(facts).toHaveTextContent("Trần Văn Sales");
    expect(within(facts).getByText("Quá hạn")).toBeVisible();

    const table = await screen.findByRole("table", { name: "Giá vốn và biên theo bậc" });
    expect(within(table).getByRole("columnheader", { name: "Giá vốn (₫/cái)" })).toBeVisible();
    const row = within(table).getAllByRole("row")[1] as HTMLElement;
    expect(row).toHaveTextContent(text("1.012"));
    expect(row).toHaveTextContent("Lúc gửi");
    expect(row).toHaveTextContent("-1,2%");
    // A negative margin is a fact in the danger ink, not an error message
    expect(row.querySelector("[data-negative='true']")).toHaveClass("text-danger");
    expect(within(row).getByText("Dưới giá vốn")).toBeVisible();
    expect(within(row).getByText("Loại sản phẩm")).toBeVisible();
    expect(row).toHaveTextContent("+10% / +30%");
    expect(screen.getByText("Theo giá vốn hiện tại")).toBeVisible();

    const plates = screen.getByRole("table", { name: "Phí khuôn so với chi phí khuôn" });
    expect(within(plates).getByText("Làm mới 3 bản × 600.000 ₫")).toBeVisible();
    expect(within(plates).getByText("Làm lại · hết hạn 1 bản · 550.000 ₫")).toBeVisible();
    expect(within(plates).getByText("Đã đổi từ lúc gửi")).toBeVisible();
  });

  it("Sales: floor and suggestion only — no cost column, the margins are never asked for", async () => {
    const api = renderDetail("SALES_STAFF", PENDING);
    const table = await screen.findByRole("table", { name: "Bậc giá so với khung giá" });
    expect(within(table).queryByText("Giá vốn (₫/cái)")).toBeNull();
    expect(screen.queryByRole("table", { name: "Giá vốn và biên theo bậc" })).toBeNull();
    expect(screen.queryByText("Biên")).toBeNull();
    expect(marginCalls(api)).toBe(0);
    // By when the manager should answer is a fact of the submission, not a second strip
    expect(screen.getByText("Hạn duyệt")).toBeVisible();
  });

  it("a 403 on the margins reads as a reader without margins: the plain table, no error, no empty cost column", async () => {
    renderDetail("SALES_MANAGER", PENDING, {
      margins: () => {
        throw new ApiError(403, "FORBIDDEN", "Access denied");
      },
    });
    expect(await screen.findByRole("table", { name: "Bậc giá so với khung giá" })).toBeVisible();
    expect(screen.queryByText("Giá vốn (₫/cái)")).toBeNull();
    expect(screen.queryByText("Không tải được giá vốn và biên.")).toBeNull();
  });

  it("the margins fail → the error, a retry, and the submission's table to decide on", async () => {
    let calls = 0;
    renderDetail("SALES_MANAGER", PENDING, {
      margins: () => {
        calls += 1;
        throw new ApiError(500, "INTERNAL_ERROR", "");
      },
    });
    const message = await screen.findByText("Không tải được giá vốn và biên.");
    expect(screen.getByRole("table", { name: "Bậc giá so với khung giá" })).toBeVisible();
    await userEvent.click(
      within(message.parentElement as HTMLElement).getByRole("button", { name: "Thử lại" }),
    );
    await waitFor(() => expect(calls).toBeGreaterThan(1));
  });
});

describe("approving", () => {
  it("below cost: the reason is required; 'Sale đọc được' needs a note; the body is the BE's", async () => {
    const api = renderDetail("SALES_MANAGER", PENDING, {
      post: { [`${detailUrl}/price-approval`]: () => ({ ...PENDING, status: "SENT", version: 3 }) },
    });
    await screen.findByRole("table", { name: "Giá vốn và biên theo bậc" });
    const dialog = await openApprove();
    const confirm = within(dialog).getByRole("button", { name: "Duyệt giá" });
    const toSales = within(dialog).getByRole("checkbox", { name: "Sale đọc được" });
    expect(within(dialog).getByText("Dưới giá vốn")).toBeVisible();
    expect(confirm).toBeDisabled();
    expect(toSales).toBeDisabled();
    await userEvent.type(
      within(dialog).getByLabelText(/Lý do duyệt dưới giá vốn/),
      "Khách chiến lược",
    );
    expect(confirm).toBeEnabled();
    await userEvent.click(toSales);
    await userEvent.click(confirm);
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith(`${detailUrl}/price-approval`, {
        version: 2,
        note: "Khách chiến lược",
        noteToSales: true,
      }),
    );
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("not below cost: the note is optional and Sales do not read it unless ticked", async () => {
    const api = renderDetail("SALES_MANAGER", PENDING, {
      margins: () => ({ ...MARGINS, belowCost: false }),
      post: { [`${detailUrl}/price-approval`]: () => ({ ...PENDING, status: "SENT", version: 3 }) },
    });
    await screen.findByRole("table", { name: "Giá vốn và biên theo bậc" });
    const dialog = await openApprove();
    await userEvent.type(within(dialog).getByLabelText("Ghi chú"), "OK");
    await userEvent.click(within(dialog).getByRole("button", { name: "Duyệt giá" }));
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith(`${detailUrl}/price-approval`, {
        version: 2,
        note: "OK",
      }),
    );
  });

  it("the BE finds a price below cost on the approval day (400) → said under the note, the dialog stays", async () => {
    renderDetail("SALES_MANAGER", PENDING, {
      margins: () => ({ ...MARGINS, belowCost: false }),
      post: {
        [`${detailUrl}/price-approval`]: () => {
          throw new ApiError(
            400,
            "QUOTE_BELOW_COST_REASON_REQUIRED",
            "Duyệt giá dưới giá vốn phải ghi lý do.",
            { note: "Say why a price below cost is approved" },
          );
        },
      },
    });
    await screen.findByRole("table", { name: "Giá vốn và biên theo bậc" });
    const dialog = await openApprove();
    await userEvent.click(within(dialog).getByRole("button", { name: "Duyệt giá" }));
    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      "Duyệt giá dưới giá vốn phải ghi lý do.",
    );
    expect(within(dialog).getByRole("button", { name: "Duyệt giá" })).toBeDisabled();
    expect(within(dialog).getByLabelText(/Lý do duyệt dưới giá vốn/)).toBeVisible();
  });

  it("a break with no cost now (ready false) → approving is off", async () => {
    renderDetail("SALES_MANAGER", PENDING, {
      margins: () => ({ ...MARGINS, ready: false, belowCost: false, figuresAt: "SUBMISSION" }),
    });
    await screen.findByRole("table", { name: "Giá vốn và biên theo bậc" });
    const dialog = await openApprove();
    expect(within(dialog).getByText("Có bậc chưa có giá vốn")).toBeVisible();
    expect(within(dialog).getByRole("button", { name: "Duyệt giá" })).toBeDisabled();
  });

  it("version conflict (409 OPTIMISTIC_LOCK) → the dialog closes, the quote reloads, the page says so", async () => {
    const error = vi.spyOn(toast, "error");
    const api = renderDetail("SALES_MANAGER", PENDING, {
      margins: () => ({ ...MARGINS, belowCost: false }),
      post: {
        [`${detailUrl}/price-approval`]: () => {
          throw new ApiError(409, "OPTIMISTIC_LOCK", "Báo giá vừa thay đổi.");
        },
      },
    });
    await screen.findByRole("table", { name: "Giá vốn và biên theo bậc" });
    const reads = () => api.get.mock.calls.filter((call) => call[0] === detailUrl).length;
    const before = reads();
    const dialog = await openApprove();
    await userEvent.click(within(dialog).getByRole("button", { name: "Duyệt giá" }));
    await waitFor(() => expect(error).toHaveBeenCalledWith("Dữ liệu vừa thay đổi, đã tải lại."));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await waitFor(() => expect(reads()).toBeGreaterThan(before));
  });

  it("decided meanwhile by someone else (409 QUOTE_PRICE_REVIEW_NOT_PENDING) → closes with the BE's sentence", async () => {
    const error = vi.spyOn(toast, "error");
    renderDetail("SALES_MANAGER", PENDING, {
      margins: () => ({ ...MARGINS, belowCost: false }),
      post: {
        [`${detailUrl}/price-approval`]: () => {
          throw new ApiError(
            409,
            "QUOTE_PRICE_REVIEW_NOT_PENDING",
            "Báo giá QT-1 không ở trạng thái chờ duyệt giá.",
          );
        },
      },
    });
    await screen.findByRole("table", { name: "Giá vốn và biên theo bậc" });
    const dialog = await openApprove();
    await userEvent.click(within(dialog).getByRole("button", { name: "Duyệt giá" }));
    await waitFor(() =>
      expect(error).toHaveBeenCalledWith("Báo giá QT-1 không ở trạng thái chờ duyệt giá."),
    );
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });
});

describe("returning and what Sales see afterwards", () => {
  it("return: the reason is required and sent as the BE's `reason`", async () => {
    const api = renderDetail("SALES_MANAGER", PENDING, {
      post: { [`${detailUrl}/price-rejection`]: () => ({ ...DRAFT, version: 3 }) },
    });
    await userEvent.click(await screen.findByRole("button", { name: "Thao tác khác với báo giá" }));
    await userEvent.click(await screen.findByRole("button", { name: /Từ chối/ }));
    const dialog = await screen.findByRole("dialog");
    const confirm = within(dialog).getByRole("button", { name: "Từ chối giá" });
    expect(confirm).toBeDisabled();
    await userEvent.type(within(dialog).getByLabelText(/Lý do từ chối/), "Giá thấp quá");
    await userEvent.click(confirm);
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith(`${detailUrl}/price-rejection`, {
        version: 2,
        reason: "Giá thấp quá",
      }),
    );
  });

  it("returned: Sales read who, why, and the way back — edit and send again", async () => {
    renderDetail("SALES_STAFF", {
      ...DRAFT,
      priceReview: review({
        outcome: "REJECTED",
        decidedAt: "2026-11-12T08:00:00Z",
        decidedByName: "Lê Quản Lý",
        note: "Giá thấp quá",
      }),
    });
    expect(await screen.findByText(/Giá bị Lê Quản Lý từ chối lúc/)).toBeVisible();
    expect(screen.getByText("Giá thấp quá")).toBeVisible();
    expect(screen.getAllByRole("link", { name: /Sửa báo giá/ }).length).toBeGreaterThan(0);
  });

  it("approved with the note shown to Sales: Sales read it; the BE leaves it out otherwise", async () => {
    const approved = (note: string | null) => ({
      ...DRAFT,
      status: "SENT",
      priceReview: review({
        outcome: "APPROVED",
        decidedAt: "2026-11-12T08:00:00Z",
        decidedByName: "Lê Quản Lý",
        note,
      }),
    });
    renderDetail("SALES_STAFF", approved("Khách lớn, giữ giá"));
    expect(await screen.findByText(/Giá đã được Lê Quản Lý duyệt lúc/)).toBeVisible();
    expect(screen.getByText("Khách lớn, giữ giá")).toBeVisible();
  });
});
