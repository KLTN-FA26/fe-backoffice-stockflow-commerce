/**
 * Q-1 (HOP-DONG-API-1 §C-Q, §E11): danh sách báo giá lọc "Khách của tôi" (`responsibleToMe`, mặc định bật ở hồ sơ Kinh
 * doanh) và hạn hiệu lực (`validUntilTo`) — cả hai là cờ URL gửi thẳng BE, cùng tham số cho số đếm theo trạng thái.
 */
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { bePage, mockApi, renderScreen } from "@/test/api-screen";

import { QuoteList } from "..";
import { CUSTOMER, CUSTOMER_ID, QUOTE_ROW } from "../__fixtures__/quote-ds02";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

type Params = URLSearchParams | undefined;

function setup(role: "SALES_STAFF" | "SALES_MANAGER" | "ORDER_COORDINATOR", search = "") {
  const lists: URLSearchParams[] = [];
  const counts: URLSearchParams[] = [];
  mockApi(role, {
    get: {
      "/quotes": (params) => {
        lists.push(params as URLSearchParams);
        return bePage([QUOTE_ROW]);
      },
      "/quotes/status-counts": (params) => {
        counts.push(params as URLSearchParams);
        return { total: 1, byStatus: { SENT: 1 }, priceReviewPending: 0 };
      },
      [`/customers/${CUSTOMER_ID}`]: () => CUSTOMER,
    },
  });
  renderScreen(<QuoteList />, role, search);
  return { lists, counts, last: () => lists.at(-1) as Params };
}

describe("Báo giá — lọc Khách của tôi theo hồ sơ công việc", () => {
  it("Kinh doanh (lập báo giá): mặc định gửi responsibleToMe=true, công tắc bật; tắt thì gửi lại không có cờ", async () => {
    const { lists, counts, last } = setup("SALES_STAFF");
    await screen.findByText(QUOTE_ROW.quoteNumber);
    expect(lists.every((params) => params.get("responsibleToMe") === "true")).toBe(true);
    await waitFor(() => expect(counts.at(-1)?.get("responsibleToMe")).toBe("true"));
    const toggle = screen.getByRole("switch", { name: "Khách của tôi" });
    expect(toggle).toHaveAttribute("aria-checked", "true");
    await userEvent.click(toggle);
    await waitFor(() => expect(last()?.get("responsibleToMe")).toBeNull());
    expect(toggle).toHaveAttribute("aria-checked", "false");
  });

  it("Quản lý kinh doanh: mặc định xem tất cả (không gửi cờ), bật công tắc thì gửi", async () => {
    const { lists, last } = setup("SALES_MANAGER");
    await screen.findByText(QUOTE_ROW.quoteNumber);
    expect(lists.every((params) => params.get("responsibleToMe") === null)).toBe(true);
    await userEvent.click(screen.getByRole("switch", { name: "Khách của tôi" }));
    await waitFor(() => expect(last()?.get("responsibleToMe")).toBe("true"));
  });

  it("Điều phối đơn (không khớp hồ sơ nào): không gửi cờ", async () => {
    const { lists } = setup("ORDER_COORDINATOR");
    await screen.findByText(QUOTE_ROW.quoteNumber);
    expect(lists.every((params) => params.get("responsibleToMe") === null)).toBe(true);
  });

  it("link 'Sắp hết hạn' của Việc của bạn: gửi BE đúng status, validUntilTo, responsibleToMe; có chip để bỏ", async () => {
    const { last } = setup(
      "SALES_STAFF",
      "?status=SENT&validUntilTo=2026-12-02&responsibleToMe=true",
    );
    await screen.findByText(QUOTE_ROW.quoteNumber);
    const params = last();
    expect(params?.getAll("status")).toEqual(["SENT"]);
    expect(params?.get("validUntilTo")).toBe("2026-12-02");
    expect(params?.get("responsibleToMe")).toBe("true");
    expect(screen.getByText(/≤ 02\/12\/2026/)).toBeInTheDocument();
  });

  it("URL nói rõ responsibleToMe=false thì hồ sơ Kinh doanh cũng xem tất cả", async () => {
    const { lists } = setup("SALES_STAFF", "?responsibleToMe=false");
    await screen.findByText(QUOTE_ROW.quoteNumber);
    expect(lists.every((params) => params.get("responsibleToMe") === null)).toBe(true);
  });
});
