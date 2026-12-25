import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { bePage, mockApi, renderScreen } from "@/test/api-screen";
import "@/test/jsdom-popover";

import { ProjectQuoteRequestList } from "..";
import { primaryQuoteRequestAction, quoteRequestActions } from "../lifecycle";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

const LIST = "/design-project-quote-requests";
const REQUEST_ID = "0q000000-0000-7000-8000-000000000001";
const CUSTOMER_ID = "0c000000-0000-7000-8000-000000000009";
const QUOTE_ID = "0z000000-0000-7000-8000-000000000001";

function request(overrides: Record<string, unknown> = {}) {
  return {
    id: REQUEST_ID,
    projectId: "0p000000-0000-7000-8000-000000000001",
    projectName: "Bộ ly Tết",
    customerId: CUSTOMER_ID,
    customerName: "Cửa hàng Trà Sen",
    status: "OPEN",
    requestedBy: CUSTOMER_ID,
    requestedAt: "2026-11-19T03:00:00Z",
    approvedCount: 1,
    lineCount: 1,
    lines: [
      {
        designId: "0d000000-0000-7000-8000-000000000001",
        designName: "Ly A",
        designStatus: "APPROVED",
        customerSku: "TRASEN-CUP-01",
        cartons: 50,
      },
    ],
    ...overrides,
  };
}

const headers = () => screen.getAllByRole("columnheader").map((cell) => cell.textContent);
/** Viên "Cột hiển thị **x/y**" của hàng cấu hình kiểu Vercel. */
const columnsChip = () => screen.getByText("Cột hiển thị");
const rowOf = (name: string) => screen.getByRole("link", { name }).closest("tr") as HTMLElement;

describe("Hộp yêu cầu báo giá dự án — bố cục 1366px (BO-UX-10/11, L-2, L-5)", () => {
  it("ẩn một cột qua Chọn cột hiển thị: header biến mất, chip x/y, lưu theo trình duyệt", async () => {
    mockApi("SALES_STAFF", { get: { [LIST]: () => bePage([request()]) } });
    renderScreen(<ProjectQuoteRequestList />, "SALES_STAFF");
    await screen.findByText("Cửa hàng Trà Sen");
    // Off by default so the list fits 1440 px; the column menu turns them on.
    expect(headers()).not.toContain("Giao mong muốn");
    expect(headers()).not.toContain("Tổng số thùng");
    expect(headers()).toContain("Yêu cầu lúc");
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Chọn cột hiển thị" }));
    await user.click(await screen.findByRole("option", { name: "Yêu cầu lúc" }));
    await waitFor(() => expect(headers()).not.toContain("Yêu cầu lúc"));
    expect(columnsChip()).toHaveTextContent("Cột hiển thị4/7");
    const saved = localStorage.getItem("stockflow:admin:design-project-quote-requests:columns");
    // Bản lưu còn ghi `knownColumns` (mọi cột lúc lưu, K1) — chỉ `visibleColumns` là cột đang hiện
    const visible =
      (JSON.parse(saved ?? "{}") as { visibleColumns?: string[] }).visibleColumns ?? [];
    expect(visible).toContain("customer");
    expect(visible).not.toContain("requestedAt");
  });

  it("cột thao tác ghim phải; tên dự án là link tới trang chi tiết yêu cầu", async () => {
    mockApi("SALES_STAFF", { get: { [LIST]: () => bePage([request()]) } });
    renderScreen(<ProjectQuoteRequestList />, "SALES_STAFF");
    const link = await screen.findByRole("link", { name: "Bộ ly Tết" });
    expect(link).toHaveAttribute(
      "href",
      `/admin/design-project-quote-requests/${REQUEST_ID}?customer=${CUSTOMER_ID}`,
    );
    const actionsHeader = screen.getByRole("columnheader", { name: "Thao tác" });
    expect(actionsHeader.className).toContain("sticky");
    const cell = screen.getByRole("button", { name: "Thao tác khác với Bộ ly Tết" }).closest("td");
    expect(cell?.className).toContain("right-0");
  });

  it("closedOutcome: QUOTED → 'Đã báo giá' kèm link QT-…; CLOSED_BY_STAFF → 'Đóng không báo giá' kèm lý do; trống (khách bỏ hết dòng) → 'Đã đóng'", async () => {
    mockApi("SALES_STAFF", {
      get: {
        [LIST]: () =>
          bePage([
            request({
              status: "CLOSED",
              closedOutcome: "QUOTED",
              quoteId: QUOTE_ID,
              quoteNumber: "QT-20261123-0001",
            }),
            request({
              id: "0q000000-0000-7000-8000-000000000002",
              projectName: "Bộ túi giấy",
              status: "CLOSED",
              closedOutcome: "CLOSED_BY_STAFF",
              closeReason: "Khách đổi ý",
            }),
            request({
              id: "0q000000-0000-7000-8000-000000000003",
              projectName: "Bộ hộp",
              status: "CLOSED",
              lines: [],
              approvedCount: 0,
              lineCount: 0,
            }),
          ]),
      },
    });
    renderScreen(<ProjectQuoteRequestList />, "SALES_STAFF", "?status=ALL");
    const link = await screen.findByRole("link", { name: "QT-20261123-0001" });
    expect(link).toHaveAttribute("href", `/admin/quotes/${QUOTE_ID}`);
    expect(within(rowOf("Bộ ly Tết")).getByText("Đã báo giá")).toBeInTheDocument();
    const byStaff = within(rowOf("Bộ túi giấy"));
    expect(byStaff.getByText("Đóng không báo giá")).toBeInTheDocument();
    expect(byStaff.getByText("Lý do đóng: Khách đổi ý")).toBeInTheDocument();
    expect(within(rowOf("Bộ hộp")).getByText("Đã đóng")).toBeInTheDocument();
  });

  it("đã chốt nhưng chưa có báo giá: dòng nói bước của yêu cầu xin giá và mở được yêu cầu đó, không nói 'Đã đóng'", async () => {
    mockApi("SALES_STAFF", {
      get: {
        [LIST]: () =>
          bePage([
            request({
              status: "CLOSED",
              closedOutcome: "QUOTED",
              pricingRequest: {
                id: "PR-1",
                requestNumber: "YCG-20261223-0005",
                status: "AWAITING_COST",
              },
            }),
          ]),
      },
    });
    renderScreen(<ProjectQuoteRequestList />, "SALES_STAFF", "?status=ALL");
    const link = await screen.findByRole("link", { name: "YCG-20261223-0005" });
    expect(link).toHaveAttribute("href", "/admin/sales/pricing-requests/PR-1");
    const row = within(rowOf("Bộ ly Tết"));
    expect(row.getByText("Chờ giá vốn")).toBeInTheDocument();
    expect(row.queryByText("Đã đóng")).not.toBeInTheDocument();
  });

  it("ô khách là bộ lọc tuỳ chọn: không dấu *, không câu luật kích hoạt portal (L-5)", async () => {
    mockApi("SALES_STAFF", { get: { [LIST]: () => bePage([request()]) } });
    renderScreen(<ProjectQuoteRequestList />, "SALES_STAFF");
    await screen.findByText("Cửa hàng Trà Sen");
    expect(screen.queryByText(/kích hoạt portal/)).toBeNull();
    expect(screen.queryByText("(bắt buộc)")).toBeNull();
  });

  it("nút chính: Chốt yêu cầu khi mọi dòng đã duyệt và có SKU riêng, Mở chat khi còn dòng chờ duyệt", () => {
    const all = () => true;
    const ready = quoteRequestActions(request() as never, all);
    expect(primaryQuoteRequestAction(ready)?.id).toBe("create-quote");
    const blocked = quoteRequestActions(
      request({
        approvedCount: 0,
        lines: [
          {
            designId: "0d000000-0000-7000-8000-000000000001",
            designName: "Ly A",
            designStatus: "PENDING_REVIEW",
            cartons: 50,
          },
        ],
      }) as never,
      all,
    );
    expect(primaryQuoteRequestAction(blocked)?.id).toBe("open-chat");
  });
});
