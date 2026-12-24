/**
 * Tiến độ bảy bước ở đầu khung hồ sơ của chi tiết yêu cầu báo giá (BE `GET /design-project-quote-requests/{id}/progress`,
 * `sales-quotes:READ`): bước theo trạng thái BE gửi, lỗi 409 hiện câu BE, không quyền thì giữ vòng đời ba bước cũ.
 */
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { apiError, bePage, mockApi, renderScreen } from "@/test/api-screen";

import { ProjectQuoteRequestDetail } from "..";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

afterEach(() => vi.restoreAllMocks());

const REQUEST_ID = "0q000000-0000-7000-8000-000000000002";
const CUSTOMER_ID = "0c000000-0000-7000-8000-000000000009";
const DESIGN_ID = "0d000000-0000-7000-8000-000000000001";
const PROGRESS = `/design-project-quote-requests/${REQUEST_ID}/progress`;

const request = {
  id: REQUEST_ID,
  projectId: "0p000000-0000-7000-8000-000000000001",
  projectName: "Bộ ly Tết",
  customerId: CUSTOMER_ID,
  customerName: "Cửa hàng Trà Sen",
  requestedBy: CUSTOMER_ID,
  requestedAt: "2026-11-19T03:00:00Z",
  status: "OPEN",
  version: 3,
  approvedCount: 1,
  lineCount: 1,
  lines: [
    {
      designId: DESIGN_ID,
      designName: "Ly A",
      designStatus: "APPROVED",
      customerSku: "TS-01",
      cartons: 10,
    },
  ],
};

const step = (key: string, state: string, role: string, extra: Record<string, unknown> = {}) => ({
  key,
  state,
  holder: { role },
  overdue: false,
  ...extra,
});

/** Báo giá đã gửi, khách xin sửa: bước gửi xong, bước trả lời đang làm; duyệt giá không cần. */
const progress = {
  requestId: REQUEST_ID,
  requestStatus: "CLOSED",
  quoteId: "0z000000-0000-7000-8000-000000000001",
  quoteNumber: "QT-20261201-0001",
  quoteStatus: "CHANGES_REQUESTED",
  steps: [
    step("SALES_REVIEW", "DONE", "SALES", { done: 1, total: 1 }),
    step("TECHNICAL_REVIEW", "DONE", "PRODUCTION_COORDINATOR", { done: 1, total: 1 }),
    step("COSTING", "DONE", "ACCOUNTANT", { done: 1, total: 1 }),
    step("DRAFTING", "DONE", "SALES"),
    step("PRICE_REVIEW", "SKIPPED", "SALES_MANAGER"),
    step("SENT", "DONE", "CUSTOMER"),
    step("CUSTOMER_ANSWER", "CURRENT", "SALES", {
      since: "2026-12-02T03:00:00Z",
      outcome: "CHANGES_REQUESTED",
    }),
  ],
};

function routes(progressHandler: () => unknown) {
  return {
    get: {
      "/design-project-quote-requests": () => bePage([request]),
      [`/designs/${DESIGN_ID}`]: () => ({ id: DESIGN_ID, name: "Ly A" }),
      [PROGRESS]: progressHandler,
    },
  };
}

const renderDetail = (role: "SALES_STAFF" | "ACCOUNTANT") =>
  renderScreen(
    <ProjectQuoteRequestDetail requestId={REQUEST_ID} />,
    role,
    `?customer=${CUSTOMER_ID}`,
  );

describe("Quote request progress on the request page", () => {
  it("folds the seven steps the BE sent to the ones around the current step; the button shows them all", async () => {
    mockApi(
      "SALES_STAFF",
      routes(() => progress),
    );
    renderDetail("SALES_STAFF");
    const list = await screen.findByRole("list", { name: "Tiến độ yêu cầu báo giá" });
    expect(within(list).getAllByRole("listitem")).toHaveLength(4);
    await userEvent.click(screen.getByRole("button", { name: "+3 bước" }));
    const items = within(
      screen.getByRole("list", { name: "Tiến độ yêu cầu báo giá" }),
    ).getAllByRole("listitem");
    expect(items).toHaveLength(7);
    expect(items[4]).toHaveTextContent("Duyệt giá: Bỏ qua");
    expect(items[6]).toHaveAttribute("aria-current", "step");
    expect(items[6]).toHaveTextContent("Khách trả lời: Đang làm");
    expect(items[6]).toHaveTextContent("Sale");
    expect(items[6]).toHaveTextContent("Từ 02/12/2026 10:00");
    expect(items[6]).toHaveTextContent("Khách xin sửa");
    expect(screen.queryByText("Khách gửi yêu cầu")).toBeNull();
  });

  it("409 CUSTOMER_OWNED_BY_OTHER_SALES shows the BE's sentence, no retry", async () => {
    const message = "Khách này do Sale khác phụ trách";
    mockApi(
      "SALES_STAFF",
      routes(() => {
        throw apiError(409, "CUSTOMER_OWNED_BY_OTHER_SALES", undefined, message);
      }),
    );
    renderDetail("SALES_STAFF");
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(message);
    expect(within(alert).queryByRole("button")).toBeNull();
  });

  it("a server error offers a retry", async () => {
    mockApi(
      "SALES_STAFF",
      routes(() => {
        throw apiError(500, "INTERNAL_ERROR");
      }),
    );
    renderDetail("SALES_STAFF");
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Không tải được tiến độ.");
    expect(within(alert).getByRole("button", { name: "Thử lại" })).toBeInTheDocument();
  });

  it("without sales-quotes:READ the old lifecycle stays and progress is never asked for", async () => {
    const { get } = mockApi(
      "ACCOUNTANT",
      routes(() => progress),
      {
        extra: ["design-quote-requests:READ"],
      },
    );
    renderDetail("ACCOUNTANT");
    expect(await screen.findByText("Khách gửi yêu cầu")).toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "Tiến độ yêu cầu báo giá" })).toBeNull();
    expect(get.mock.calls.some(([url]) => url === PROGRESS)).toBe(false);
  });
});
