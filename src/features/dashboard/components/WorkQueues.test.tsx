/**
 * "Việc của bạn" theo hồ sơ công việc (HOP-DONG-API-1 §E2): một lệnh BE mỗi hàng, link mang đúng tham số BE, năm trạng
 * thái (đang tải không hiện 0, có số, không có việc, lỗi + Thử lại, thiếu quyền = ẩn), giờ cập nhật.
 */
import { cleanup, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { delay, http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { WORK_QUEUE_LABELS as L } from "@/constants/dashboard";

import { ROLE_PERMISSIONS } from "@/test/api-screen";

import { dashboardPermissions, renderDashboard, signInDashboardActor } from "../test-support";
import { workQueueCards, workQueueHref } from "../work-queues";
import { WorkQueues } from "./WorkQueues";

import type { WorkProfileKey } from "@/components/backoffice/work-profiles";
import type { PermissionCode } from "@/lib/auth";

const server = setupServer();
beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
beforeEach(() => signInDashboardActor());
afterEach(() => {
  cleanup();
  server.resetHandlers();
});
afterAll(() => server.close());

const ok = (data: unknown) => HttpResponse.json({ success: true, data });
const page = (totalElements: number) => ({
  items: [],
  page: 0,
  size: 1,
  totalElements,
  totalPages: totalElements,
  hasNext: false,
  hasPrevious: false,
});

/** Trả lời mọi lệnh đếm theo hình dạng của endpoint (trang / G-1 / Q-7); ghi lại từng request. */
function countEverything(count: (path: string, params: URLSearchParams) => number) {
  const seen: URL[] = [];
  server.use(
    http.get(/\/api\/backend\/(?!identity\/).*/, ({ request }) => {
      const url = new URL(request.url);
      seen.push(url);
      const value = count(url.pathname, url.searchParams);
      if (url.pathname.endsWith("/delivery-failures/count")) return ok({ count: value });
      if (url.pathname.endsWith("/production-progress"))
        return ok({ rows: page(value), orderCount: value });
      return ok(page(value));
    }),
  );
  return seen;
}

const allCodesOf = (profile: WorkProfileKey): PermissionCode[] => [
  ...new Set(
    workQueueCards(profile, "2026-11-29").flatMap((card) =>
      card.rows.flatMap((r) => r.permissions),
    ),
  ),
];
const cardOf = (title: string) => screen.queryByRole("region", { name: title });

describe.each(["sales", "sales-lead", "finance"] as const)("hồ sơ %s", (profile) => {
  it("mỗi hàng đúng một lệnh BE; link của hàng mang đúng tham số BE của lệnh đó", async () => {
    server.use(dashboardPermissions(allCodesOf(profile)));
    const seen = countEverything(() => 2);
    renderDashboard(<WorkQueues profile={profile} />);
    const rows = workQueueCards(profile, "2026-11-29").flatMap((card) => card.rows);
    await waitFor(() => expect(seen).toHaveLength(rows.length));
    for (const row of rows) {
      const sent = seen.filter((url) => url.pathname.endsWith(row.path));
      const match = sent.find((url) => {
        const params = Object.fromEntries(url.searchParams.entries());
        delete params.page;
        delete params.size;
        // `validUntilTo` theo ngày thật của máy chạy test — so phần còn lại
        if (row.params.validUntilTo) delete params.validUntilTo;
        const expected = { ...row.params };
        delete expected.validUntilTo;
        return JSON.stringify(params) === JSON.stringify(expected);
      });
      expect(match, row.key).toBeDefined();
    }
    for (const link of await screen.findAllByRole("link"))
      expect(link.getAttribute("href")).toMatch(/^\/admin\//);
  });
});

describe("năm trạng thái của thẻ", () => {
  const SALES_QUOTES: PermissionCode[] = ["sales-quotes:READ"];

  it("đang tải → không bao giờ hiện 0; có số → số + link + giờ cập nhật", async () => {
    server.use(dashboardPermissions(SALES_QUOTES));
    server.use(
      http.get(/\/api\/backend\/quotes/, async () => {
        await delay(50);
        return ok(page(4));
      }),
    );
    renderDashboard(<WorkQueues profile="sales" />);
    const card = await screen.findByRole("region", { name: L.cards.quotesToContinue });
    // Đang tải được đọc ra (tên link + aria-busy), không chỉ là khối xám
    const loading = within(card).getByRole("link", {
      name: new RegExp(`${L.rows.quoteChangesRequested}.*${L.loading}`),
    });
    expect(loading).toHaveAttribute("aria-busy", "true");
    expect(within(card).queryByText("0")).not.toBeInTheDocument();
    // Tên truy cập của link có cả số đếm (BO1-10)
    const link = await within(card).findByRole("link", {
      name: new RegExp(`${L.rows.quoteChangesRequested}.*4`),
    });
    expect(link).not.toHaveAttribute("aria-busy", "true");
    await waitFor(() => expect(link).toHaveTextContent("4"));
    expect(link).toHaveAttribute(
      "href",
      "/admin/quotes?status=CHANGES_REQUESTED&responsibleToMe=true",
    );
    expect(within(card).getByText(/^Cập nhật lúc \d{2}:\d{2}$/)).toBeInTheDocument();
  });

  it('mọi hàng bằng 0 → "Không có việc cần xử lý"', async () => {
    server.use(dashboardPermissions(SALES_QUOTES));
    countEverything(() => 0);
    renderDashboard(<WorkQueues profile="sales" />);
    const card = await screen.findByRole("region", { name: L.cards.quotesToContinue });
    expect(await within(card).findByText(L.empty)).toBeInTheDocument();
    expect(within(card).queryByRole("link")).not.toBeInTheDocument();
  });

  it("lỗi một hàng → hàng đó báo lỗi + Thử lại; thử lại thành công thì hiện số", async () => {
    server.use(dashboardPermissions(SALES_QUOTES));
    let fail = true;
    server.use(
      http.get(/\/api\/backend\/quotes/, ({ request }) => {
        const status = new URL(request.url).searchParams.get("status");
        if (status === "ACCEPTED" && fail)
          return HttpResponse.json({ success: false, message: "boom" }, { status: 500 });
        return ok(page(1));
      }),
    );
    renderDashboard(<WorkQueues profile="sales" />);
    const card = await screen.findByRole("region", { name: L.cards.quotesToContinue });
    const retry = await within(card).findByRole("button", { name: L.retry });
    expect(within(card).getByText(L.error)).toBeInTheDocument();
    // Hàng khác vẫn có số
    expect(
      within(card).getByRole("link", { name: L.openList(L.rows.quoteChangesRequested, "1") }),
    ).toHaveTextContent("1");
    fail = false;
    await userEvent.click(retry);
    expect(
      await within(card).findByRole("link", { name: L.openList(L.rows.quoteAccepted, "1") }),
    ).toHaveTextContent("1");
  });
});

describe("hàng thiếu quyền thì ẩn — theo bộ quyền của ba vai trò", () => {
  it("Sale: có báo giá, yêu cầu báo giá, chat; không có hợp đồng (thiếu sales-contracts:READ trong bộ này)", async () => {
    server.use(dashboardPermissions(ROLE_PERMISSIONS.SALES_STAFF));
    countEverything(() => 1);
    renderDashboard(<WorkQueues profile="sales" />);
    expect(await screen.findByRole("region", { name: L.cards.quotesToContinue })).toBeVisible();
    expect(cardOf(L.cards.quoteRequests)).toBeInTheDocument();
    expect(cardOf(L.cards.waitingCustomers)).toBeInTheDocument();
    expect(cardOf(L.cards.contractsToFollow)).not.toBeInTheDocument();
    const afterSales = cardOf(L.cards.afterSales) as HTMLElement;
    // Có sales-orders:READ nhưng không có sales-rmas:READ trong bộ này
    expect(within(afterSales).queryByText(L.rows.returnsOpen)).not.toBeInTheDocument();
    expect(within(afterSales).getByText(L.rows.deliveriesToDecide)).toBeInTheDocument();
  });

  it("Quản lý kinh doanh: giá chờ duyệt có; điều khoản / chữ ký công ty không (thiếu mã duyệt)", async () => {
    server.use(dashboardPermissions(ROLE_PERMISSIONS.SALES_MANAGER));
    countEverything(() => 1);
    renderDashboard(<WorkQueues profile="sales-lead" />);
    const card = await screen.findByRole("region", { name: L.cards.awaitingApproval });
    expect(within(card).getByText(L.rows.priceReviewPending)).toBeInTheDocument();
    expect(within(card).queryByText(L.rows.termsReviewPending)).not.toBeInTheDocument();
    expect(within(card).queryByText(L.rows.companySignaturePending)).not.toBeInTheDocument();
  });

  it("Kế toán: tiền về chưa gán và duyệt công nợ; không có hàng của Sale", async () => {
    server.use(dashboardPermissions(ROLE_PERMISSIONS.ACCOUNTANT));
    countEverything(() => 1);
    renderDashboard(<WorkQueues profile="finance" />);
    expect(await screen.findByRole("region", { name: L.cards.unmatchedMoney })).toBeVisible();
    const credit = cardOf(L.cards.creditReview) as HTMLElement;
    expect(
      within(credit).getByRole("link", { name: new RegExp(L.rows.creditHolds) }),
    ).toHaveAttribute("href", "/admin/orders/credit-holds?tab=orders");
    expect(cardOf(L.cards.quotesToContinue)).not.toBeInTheDocument();
  });

  it("không có quyền hàng nào → không có thẻ nào, không gọi BE", async () => {
    server.use(dashboardPermissions([]));
    const seen = countEverything(() => 1);
    renderDashboard(<WorkQueues profile="finance" />);
    await waitFor(() => expect(document.querySelector("[aria-busy]")).toBeNull());
    expect(screen.queryByRole("region")).not.toBeInTheDocument();
    expect(seen).toHaveLength(0);
  });
});

describe("link hàng chat theo khoá URL của hộp thư (§E2)", () => {
  it("Hội thoại có tin chưa đọc → /admin/chat?scope=mine&unread=1", () => {
    const chat = workQueueCards("sales", "2026-11-29")
      .flatMap((card) => card.rows)
      .find((row) => row.key === "unread-conversations");
    expect(chat && workQueueHref(chat)).toBe("/admin/chat?scope=mine&unread=1");
  });
});
