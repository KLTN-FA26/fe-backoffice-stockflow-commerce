/**
 * "Việc của bạn" kiểu C: một lệnh BE mỗi hàng (đúng tham số của danh sách), dải "Làm ngay", thẻ phân hệ, việc chờ người
 * khác mờ ở cuối thẻ, hàng 0 vẫn hiện "0", ngày trống (thẻ vẫn hiện), hàng lỗi riêng lẻ, gate theo quyền.
 */
import { cleanup, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { delay, http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { WORK_QUEUE_LABELS as L } from "@/constants/dashboard";

import { ROLE_PERMISSIONS } from "@/test/api-screen";

import { dashboardPermissions, renderDashboard, signInDashboardActor } from "../../test-support";
import { WORK_QUICK_LINKS } from "../../work-quick-links";
import { workQueueCards } from "../../work-queues";
import { WorkHome } from "./WorkHome";

import type { PermissionCode } from "@/lib/auth";
import type { WorkHomeProfile } from "../../work-queues";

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

const EMPTY_WORK_HOME = {
  asOf: "2026-11-29T03:00:00Z",
  unansweredQuotes: {
    count: 0,
    oldestSentAt: null,
    oldestAgeDays: null,
    followUpAfterDays: 3,
    pastFollowUp: 0,
    pastSecondFollowUp: 0,
  },
  pricingRequests: [],
  pricingRequestCount: 0,
  pricingRequestsTruncated: false,
  queues: [],
};

/** Trả lời mọi lệnh đếm theo hình dạng của endpoint (trang / G-1 / Q-7); ghi lại từng request. */
function countEverything(count: (path: string, params: URLSearchParams) => number) {
  const seen: URL[] = [];
  server.use(
    http.get(/\/api\/backend\/(?!identity\/).*/, ({ request }) => {
      const url = new URL(request.url);
      // HOP-DONG-API-A §3: thời gian chờ + yêu cầu xin giá — không phải lệnh đếm của một hàng
      if (url.pathname.endsWith("/sales/work-home")) return ok(EMPTY_WORK_HOME);
      seen.push(url);
      const value = count(url.pathname, url.searchParams);
      if (url.pathname.endsWith("/delivery-failures/count")) return ok({ count: value });
      // P7: thẻ giao thiếu chờ thực hiện — danh sách không phân trang (đếm số phần tử)
      // HOP-DONG-API-L6 D, E: phí chờ Kế toán nhập, phí giao lại phải hoàn — danh sách không phân trang
      if (
        url.pathname.endsWith("/fees-pending") ||
        url.pathname.endsWith("/refunds-owed") ||
        url.pathname.endsWith("/surcharges-pending") ||
        url.pathname.endsWith("/shortfall-cards")
      )
        return ok(Array.from({ length: value }, () => ({})));
      if (url.pathname.endsWith("/production-progress"))
        return ok({ rows: page(value), orderCount: value });
      // Soát luồng L5/L7: bản tóm tắt `total` (đợt cần lập không tính đợt chờ Sale chọn kho)
      if (url.pathname.endsWith("/releasable-batches") || url.pathname.endsWith("/short-batches"))
        return ok({ total: value, awaitingShippingWarehouse: 0, truncated: false, items: [] });
      return ok(page(value));
    }),
  );
  return seen;
}

const rowsOf = (profile: WorkHomeProfile) =>
  workQueueCards(profile, "2026-11-29").flatMap((card) => card.rows);
// Mọi mã của các hàng và của link "Mở nhanh" (link cần cả quyền mở trang đích — vòng kiểm 3, P1)
const allCodesOf = (profile: WorkHomeProfile): PermissionCode[] => [
  ...new Set([
    ...rowsOf(profile).flatMap((row) => row.permissions),
    ...WORK_QUICK_LINKS[profile].flatMap((link) => link.permissions),
  ]),
];
/** Hai hàng đợt thanh toán của Kế toán, không thêm hàng nào khác. */
const COLLECT: PermissionCode[] = ["payment-installments:READ", "payment-receipts:CREATE"];
const area = (title: string) => screen.queryByRole("region", { name: title });
/** Các hàng 0 gập dưới một nút "N mục không có việc" ở cuối lưới. */
const openIdleRows = async () =>
  userEvent.click(await screen.findByRole("button", { name: /mục không có việc/ }));

describe.each(["sales", "sales-lead", "finance", "operations"] as const)("bộ %s", (profile) => {
  it("mỗi hàng đúng một lệnh BE, gửi đúng tham số của danh sách nó mở", async () => {
    server.use(dashboardPermissions(allCodesOf(profile)));
    const seen = countEverything(() => 2);
    renderDashboard(<WorkHome profile={profile} />);
    const rows = rowsOf(profile);
    await waitFor(() => expect(seen).toHaveLength(rows.length));
    for (const row of rows) {
      const match = seen.find((url) => {
        if (!url.pathname.endsWith(row.path)) return false;
        const params = Object.fromEntries(url.searchParams.entries());
        delete params.page;
        delete params.size;
        delete params.validUntilTo;
        const expected: Record<string, string> = { ...row.params };
        delete expected.validUntilTo;
        return JSON.stringify(params) === JSON.stringify(expected);
      });
      expect(match, row.key).toBeDefined();
    }
    for (const link of await screen.findAllByRole("link"))
      expect(link.getAttribute("href")).toMatch(/^\/admin\//);
  });
});

describe("Kế toán — một ngày bận", () => {
  function busyFinance() {
    server.use(dashboardPermissions(allCodesOf("finance")));
    return countEverything((path, params) => {
      if (path.endsWith("/installments")) return params.get("overdue") === "true" ? 7 : 18;
      if (path.endsWith("/bank-transactions")) return params.get("status") === "RECEIVED" ? 6 : 0;
      if (path.endsWith("/einvoices")) return params.get("status") === "SUBMITTING" ? 1 : 0;
      return 0;
    });
  }

  it("dòng đầu: số việc (không cộng lại tập con), quá hạn, chờ người khác, phạm vi; một giờ, không nút tải riêng", async () => {
    busyFinance();
    renderDashboard(<WorkHome profile="finance" />);
    expect(await screen.findByText("24 việc")).toBeInTheDocument();
    expect(screen.getByText("7 quá hạn")).toHaveClass("text-danger");
    expect(screen.getByText("1 đang chờ người khác")).toBeInTheDocument();
    expect(screen.getByText(L.scope.finance)).toBeInTheDocument();
    expect(screen.getByText(/^Cập nhật lúc \d{2}:\d{2}$/)).toBeInTheDocument();
    // Nút tải lại là nút chung ở đầu màn (`PageReloadButton`)
    expect(screen.queryByRole("button", { name: /Làm mới|Tải lại/ })).not.toBeInTheDocument();
  });

  it("trang của kho và sản xuất giữ nút 'Làm mới' trên dòng đầu: bấm thì đọc lại số", async () => {
    server.use(
      dashboardPermissions(["sales-orders:READ", "sales-order-shipping-warehouses:UPDATE"]),
    );
    let count = 3;
    countEverything(() => count);
    renderDashboard(<WorkHome profile="operations" />);
    expect(await screen.findByText("3 việc")).toBeInTheDocument();
    count = 5;
    await userEvent.click(screen.getByRole("button", { name: L.refresh }));
    expect(await screen.findByText("5 việc")).toBeInTheDocument();
  });

  it("không có gì quá hạn, không ai phải đợi: dòng đầu chỉ nói số việc và phạm vi", async () => {
    server.use(dashboardPermissions(COLLECT));
    countEverything((_path, params) => (params.get("overdue") === "true" ? 0 : 3));
    renderDashboard(<WorkHome profile="finance" />);
    expect(await screen.findByText("3 việc")).toBeInTheDocument();
    expect(screen.queryByText(/quá hạn$/)).not.toBeInTheDocument();
    expect(screen.queryByText(/đang chờ người khác$/)).not.toBeInTheDocument();
  });

  it("dải Làm ngay: chỉ hàng quá hạn, chip mở đúng danh sách, mức khẩn nói bằng chữ", async () => {
    busyFinance();
    renderDashboard(<WorkHome profile="finance" />);
    const strip = await screen.findByRole("region", { name: L.urgent.title });
    const chip = within(strip).getByRole("link", {
      // Nhãn đã có chữ "quá hạn" → tên truy cập nói "quá hạn" đúng một lần
      name: L.openList(L.rows.installmentsOverdue, "7"),
    });
    expect(chip).toHaveAttribute("href", "/admin/payment/installments?owing=true&overdue=true");
    expect(within(strip).getAllByRole("link")).toHaveLength(1);
  });

  it("thẻ phân hệ: quá hạn lên đầu; hàng 0 gập dưới 'N mục không có việc'; chờ người khác ở cuối thẻ dưới chú thích", async () => {
    busyFinance();
    renderDashboard(<WorkHome profile="finance" />);
    await screen.findByText("24 việc");
    const collections = screen.getByRole("region", { name: L.areas.collections });
    expect(within(collections).getByText(L.rows.bankReceived)).toBeInTheDocument();
    // Hàng 0 không nằm trong thẻ; mở "N mục không có việc" mới thấy, ghi "0" màu nhạt, vẫn là link mở danh sách
    const zeroName = L.openList(L.rows.bankNeedsReview, "0");
    expect(screen.queryByRole("link", { name: zeroName })).not.toBeInTheDocument();
    expect(area(L.areas.credit)).toBeNull();
    await openIdleRows();
    const zeroRow = screen.getByRole("link", { name: zeroName });
    expect(zeroRow.getAttribute("href")).toMatch(/^\/admin\//);
    expect(within(zeroRow).getByText("0")).toHaveClass("text-ink-tertiary");
    expect(within(zeroRow).getByText("0")).not.toHaveClass("font-semibold");
    // Hàng quá hạn: số màu danger; không thêm thẻ "quá hạn" khi nhãn đã nói "quá hạn"
    expect(
      within(collections).getByRole("link", { name: L.openList(L.rows.installmentsOverdue, "7") }),
    ).toBeInTheDocument();
    expect(within(collections).queryByText(L.overdueTag)).not.toBeInTheDocument();
    // Tín dụng toàn 0 → cả thẻ nằm trong phần gập, mọi hàng ghi "0", không có tổng
    const credit = area(L.areas.credit) as HTMLElement;
    expect(credit).toBeInTheDocument();
    const creditLinks = within(credit).getAllByRole("link");
    expect(creditLinks.length).toBeGreaterThan(0);
    for (const link of creditLinks) expect(within(link).getByText("0")).toBeInTheDocument();
    expect(within(credit).queryByText(L.areaTotal("0"))).not.toBeInTheDocument();
    // Thẻ có việc đứng trước; thẻ cùng tên trong phần gập chỉ còn các hàng 0
    const [invoices] = screen.getAllByRole("region", {
      name: L.areas.invoices,
    }) as [HTMLElement];
    expect(within(invoices).getByText(L.waitingCaption)).toBeInTheDocument();
    expect(
      within(invoices).getByRole("link", {
        name: L.openList(L.rows.invoicesSubmitting, "1", L.waitingNote),
      }),
    ).toBeInTheDocument();
    const order = screen
      .getAllByRole("region")
      .map((region) => region.getAttribute("aria-labelledby"));
    expect(order.indexOf("work-area-collections")).toBeLessThan(
      order.indexOf("work-area-invoices"),
    );
  });
});

describe("trạng thái", () => {
  // Vòng kiểm 3 (P1): link "Mở nhanh: Báo giá" cần cả quyền mở trang báo giá
  const SALES_QUOTES: PermissionCode[] = ["sales-quotes:VIEW_PAGE", "sales-quotes:READ"];

  it("đang tải: không bao giờ hiện 0, tóm tắt là —; có số thì hiện số và link", async () => {
    server.use(dashboardPermissions(SALES_QUOTES));
    server.use(
      http.get(/\/api\/backend\/quotes/, async () => {
        await delay(60);
        return ok(page(4));
      }),
    );
    renderDashboard(<WorkHome profile="sales" />);
    const card = await screen.findByRole("region", { name: L.areas.quotes });
    expect(
      within(card).getByRole("link", {
        name: new RegExp(`${L.rows.quoteChangesRequested}.*${L.loading}`),
      }),
    ).toHaveAttribute("aria-busy", "true");
    expect(screen.getByText(L.summary.counting)).toBeInTheDocument();
    expect(within(card).queryByText("0")).not.toBeInTheDocument();
    const link = await within(card).findByRole("link", {
      name: L.openList(L.rows.quoteChangesRequested, "4"),
    });
    expect(link).toHaveAttribute(
      "href",
      "/admin/quotes?status=CHANGES_REQUESTED&responsibleToMe=true",
    );
    expect(await screen.findByText("12 việc")).toBeInTheDocument();
  });

  it('ngày trống: nhãn ngắn "hết việc" phía trên, các hàng 0 gập lại (mở ra vẫn thấy)', async () => {
    server.use(dashboardPermissions(allCodesOf("sales")));
    countEverything(() => 0);
    renderDashboard(<WorkHome profile="sales" />);
    expect(await screen.findByText(L.cleared.title)).toBeInTheDocument();
    // Danh sách của Sale đã có đủ ở menu phẳng cạnh trang: không lặp lại ở cuối trang
    expect(screen.queryByRole("navigation", { name: L.quickLinks.label })).not.toBeInTheDocument();
    expect(area(L.areas.quotes)).toBeNull();
    await openIdleRows();
    const quotes = area(L.areas.quotes) as HTMLElement;
    expect(quotes).toBeInTheDocument();
    expect(
      within(quotes).getByRole("link", { name: L.openList(L.rows.quoteChangesRequested, "0") }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: L.urgent.title })).not.toBeInTheDocument();
  });

  it("đang tải thì hiện đủ thẻ; toàn 0 thì còn một nút gập, mở ra đủ số hàng như lúc đang tải", async () => {
    server.use(dashboardPermissions(allCodesOf("sales")));
    server.use(
      http.get(/\/api\/backend\/(?!identity\/).*/, async ({ request }) => {
        await delay(60);
        const path = new URL(request.url).pathname;
        if (path.endsWith("/delivery-failures/count")) return ok({ count: 0 });
        if (
          path.endsWith("/shortfall-cards") ||
          path.endsWith("/fees-pending") ||
          path.endsWith("/surcharges-pending")
        )
          return ok([]);
        if (path.endsWith("/production-progress")) return ok({ rows: page(0), orderCount: 0 });
        if (path.endsWith("/releasable-batches") || path.endsWith("/short-batches"))
          return ok({ total: 0, awaitingShippingWarehouse: 0, truncated: false, items: [] });
        return ok(page(0));
      }),
    );
    renderDashboard(<WorkHome profile="sales" />);
    await screen.findByRole("region", { name: L.areas.quotes });
    const rows = () => screen.queryAllByRole("listitem").length;
    const whileLoading = rows();
    expect(whileLoading).toBeGreaterThan(0);
    await screen.findByText(L.cleared.title);
    expect(rows()).toBe(0);
    await openIdleRows();
    expect(rows()).toBe(whileLoading);
  });

  it("một hàng lỗi: chỉ hàng đó báo lỗi + Thử lại, các hàng khác vẫn có số; thử lại được", async () => {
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
    renderDashboard(<WorkHome profile="sales" />);
    const retry = await screen.findByRole("button", { name: L.retryRow(L.rows.quoteAccepted) });
    const card = screen.getByRole("region", { name: L.areas.quotes });
    expect(within(card).getByText(L.error)).toBeInTheDocument();
    expect(
      within(card).getByRole("link", { name: L.openList(L.rows.quoteChangesRequested, "1") }),
    ).toBeInTheDocument();
    // Tổng chưa biết khi còn hàng lỗi
    expect(screen.getByText(L.summary.counting)).toBeInTheDocument();
    fail = false;
    await userEvent.click(retry);
    expect(
      await within(card).findByRole("link", { name: L.openList(L.rows.quoteAccepted, "1") }),
    ).toBeInTheDocument();
  });
});

describe("hàng chờ chỉ có một chứng từ", () => {
  const WAITING_QUOTE = {
    id: "q-9803",
    quoteNumber: "QT-20261222-9803",
    customerName: "Công ty Bánh Mì Việt",
  };
  const only = (item: unknown, total = 1) =>
    server.use(
      http.get(/\/api\/backend\/(?!identity\/).*/, () => ok({ ...page(total), items: [item] })),
    );
  const REVIEW: PermissionCode[] = ["sales-quotes:READ", "sales-quote-price-approvals:APPROVE"];
  const label = L.rows.priceReviewPending;

  it("ghi tên chứng từ và khách, mở thẳng chứng từ đó", async () => {
    server.use(dashboardPermissions([...REVIEW, "sales-quotes:VIEW_PAGE"]));
    only(WAITING_QUOTE);
    renderDashboard(<WorkHome profile="sales-lead" />);
    const link = await screen.findByRole("link", {
      name: L.openItem(label, "QT-20261222-9803 · Công ty Bánh Mì Việt"),
    });
    expect(link).toHaveAttribute("href", "/admin/quotes/q-9803");
    expect(link).toHaveTextContent("QT-20261222-9803 · Công ty Bánh Mì Việt");
  });

  it("không mở được trang của chứng từ → vẫn là link tới danh sách", async () => {
    server.use(dashboardPermissions(REVIEW));
    only(WAITING_QUOTE);
    renderDashboard(<WorkHome profile="sales-lead" />);
    const link = await screen.findByRole("link", { name: L.openList(label, "1") });
    expect(link).toHaveAttribute("href", "/admin/quotes?priceReview=PENDING");
    expect(link).not.toHaveTextContent("QT-20261222-9803");
  });

  it("nhiều hơn một → không nêu tên dòng đầu, mở danh sách", async () => {
    server.use(dashboardPermissions([...REVIEW, "sales-quotes:VIEW_PAGE"]));
    only(WAITING_QUOTE, 2);
    renderDashboard(<WorkHome profile="sales-lead" />);
    const link = await screen.findByRole("link", { name: L.openList(label, "2") });
    expect(link).toHaveAttribute("href", "/admin/quotes?priceReview=PENDING");
    expect(link).not.toHaveTextContent("QT-20261222-9803");
  });

  it("dòng máy chủ trả về không nói là chứng từ nào → như trước", async () => {
    server.use(dashboardPermissions([...REVIEW, "sales-quotes:VIEW_PAGE"]));
    only({});
    renderDashboard(<WorkHome profile="sales-lead" />);
    expect(await screen.findByRole("link", { name: L.openList(label, "1") })).toHaveAttribute(
      "href",
      "/admin/quotes?priceReview=PENDING",
    );
  });

  it("hàng của kho và sản xuất vẫn mở danh sách, dù chỉ còn một chứng từ", async () => {
    server.use(
      dashboardPermissions([
        "sales-orders:READ",
        "sales-orders:VIEW_PAGE",
        "sales-order-shipping-warehouses:UPDATE",
      ]),
    );
    only({ orderId: "o-1", orderNumber: "SO-9803", customerName: "Công ty Ly C" });
    renderDashboard(<WorkHome profile="operations" />);
    const row = L.rows.ordersAwaitingWarehouse;
    const link = await screen.findByRole("link", { name: L.openList(row, "1") });
    expect(link).toHaveAttribute("href", "/admin/orders?awaitingShippingWarehouse=true");
    expect(link).not.toHaveTextContent("SO-9803");
  });

  it("dải Làm ngay mở đúng chỗ hàng mở", async () => {
    server.use(dashboardPermissions([...COLLECT, "payment-installments:VIEW_PAGE"]));
    only({ installmentId: "i-1", orderNumber: "SO-9803", customerName: "Công ty Ly C" });
    renderDashboard(<WorkHome profile="finance" />);
    const strip = await screen.findByRole("region", { name: L.urgent.title });
    expect(
      within(strip).getByRole("link", {
        name: L.openItem(L.rows.installmentsOverdue, "SO-9803 · Công ty Ly C"),
      }),
    ).toHaveAttribute("href", "/admin/payment/installments/i-1");
  });
});

describe("hàng thiếu quyền thì ẩn — theo bộ quyền của vai trò", () => {
  it("Sale: báo giá, chat; không có hợp đồng (thiếu sales-contracts:READ trong bộ này)", async () => {
    server.use(dashboardPermissions(ROLE_PERMISSIONS.SALES_STAFF));
    countEverything(() => 1);
    renderDashboard(<WorkHome profile="sales" />);
    expect(await screen.findByRole("region", { name: L.areas.quotes })).toBeVisible();
    expect(area(L.areas.chat)).toBeInTheDocument();
    expect(area(L.areas.contracts)).not.toBeInTheDocument();
    const afterSales = area(L.areas.afterSales) as HTMLElement;
    expect(within(afterSales).queryByText(L.rows.returnsOpen)).not.toBeInTheDocument();
    expect(within(afterSales).getByText(L.rows.deliveriesToDecide)).toBeInTheDocument();
  });

  it("Quản lý kinh doanh: giá chờ duyệt có; điều khoản / chữ ký công ty không (thiếu mã duyệt)", async () => {
    server.use(dashboardPermissions(ROLE_PERMISSIONS.SALES_MANAGER));
    countEverything(() => 1);
    renderDashboard(<WorkHome profile="sales-lead" />);
    const quotes = await screen.findByRole("region", { name: L.areas.quotes });
    expect(within(quotes).getByText(L.rows.priceReviewPending)).toBeInTheDocument();
    expect(screen.queryByText(L.rows.termsReviewPending)).not.toBeInTheDocument();
    expect(screen.queryByText(L.rows.companySignaturePending)).not.toBeInTheDocument();
  });

  it("Kế toán: thu tiền, tín dụng; không có hàng của Sale", async () => {
    server.use(dashboardPermissions(ROLE_PERMISSIONS.ACCOUNTANT));
    countEverything(() => 1);
    renderDashboard(<WorkHome profile="finance" />);
    expect(await screen.findByRole("region", { name: L.areas.collections })).toBeVisible();
    const credit = area(L.areas.credit) as HTMLElement;
    expect(
      within(credit).getByRole("link", { name: new RegExp(L.rows.creditHolds) }),
    ).toHaveAttribute("href", "/admin/orders/credit-holds?tab=orders");
    expect(area(L.areas.quotes)).not.toBeInTheDocument();
  });

  it("Nhân viên kho: không thấy hàng chờ duyệt điều chỉnh tồn (thiếu quyền duyệt)", async () => {
    server.use(dashboardPermissions(ROLE_PERMISSIONS.WAREHOUSE_STAFF));
    countEverything(() => 1);
    renderDashboard(<WorkHome profile="operations" fallback={<p>legacy</p>} />);
    await waitFor(() => expect(document.querySelector("[aria-busy]")).toBeNull());
    expect(screen.queryByText(L.rows.adjustmentsPending)).not.toBeInTheDocument();
  });

  it("không có quyền hàng nào → hiện bố cục thay thế, không gọi BE", async () => {
    server.use(dashboardPermissions([]));
    const seen = countEverything(() => 1);
    renderDashboard(<WorkHome profile="operations" fallback={<p>legacy</p>} />);
    expect(await screen.findByText("legacy")).toBeInTheDocument();
    expect(screen.queryByRole("region")).not.toBeInTheDocument();
    expect(seen).toHaveLength(0);
  });
});

describe("bộ kho và sản xuất", () => {
  it('ngày trống: nhãn riêng của bộ (không nói "hết việc" khi việc theo kho còn ở sàn kho), thẻ vẫn hiện', async () => {
    server.use(dashboardPermissions(allCodesOf("operations")));
    countEverything(() => 0);
    renderDashboard(
      <WorkHome profile="operations" cleared={{ title: L.cleared.operationsTitle }} />,
    );
    expect(await screen.findByText(L.cleared.operationsTitle)).toBeInTheDocument();
    expect(screen.queryByText(L.cleared.title)).not.toBeInTheDocument();
    expect(screen.getAllByRole("region").length).toBeGreaterThan(0);
  });

  it("ô của dải cũ còn quyền → thành hàng việc (chat của người giữ quyền chat)", async () => {
    server.use(dashboardPermissions(["chat-conversations:READ"]));
    countEverything(() => 4);
    renderDashboard(<WorkHome profile="operations" fallback={<p>legacy</p>} />);
    const chat = await screen.findByRole("region", { name: L.areas.chat });
    expect(
      await within(chat).findByRole("link", {
        name: L.openList(L.rows.awaitingReplyConversations, "4"),
      }),
    ).toHaveAttribute("href", "/admin/chat?awaitingReply=1");
    // Tổng của thẻ: số thấy được ẩn khỏi trình đọc, câu đọc ở chữ sr-only
    expect(within(chat).getByText(L.areaTotal("4"))).toHaveClass("sr-only");
    expect(screen.queryByText("legacy")).not.toBeInTheDocument();
  });
});
