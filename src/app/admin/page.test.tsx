import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { ADMIN_HOME_LABELS, DASHBOARD_LABELS, WORK_QUEUE_LABELS } from "@/constants/dashboard";
import { MANAGER_HOME_LABELS } from "@/constants/labels-manager-home";
import { REPORTING_LABELS, REPORTING_READ_PERMISSION } from "@/constants/reporting";
import { WAREHOUSE_FLOOR_LABELS } from "@/constants/warehouse-floor";

import { api } from "@/lib/api/client";
import { useAuthStore } from "@/lib/auth/auth-store";

import AdminDashboardPage from "./page";

const mockMode = vi.hoisted(() => ({ isMock: false }));
vi.mock("@/providers/app-providers", () => ({ useIsMock: () => mockMode.isMock }));

const server = setupServer();
const url = (path: string) =>
  new URL(`${api.defaults.baseURL ?? ""}${path}`, window.location.origin).href;

beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
beforeEach(() => {
  mockMode.isMock = false;
  // No permission → no tile and no request: the page's structure is what is under test here.
  server.use(
    http.get(url("/identity/me/permissions"), () =>
      HttpResponse.json({
        success: true,
        data: { roles: ["TEST"], permissions: [], dataScope: "ALL" },
      }),
    ),
  );
  useAuthStore.setState({
    user: {
      userId: crypto.randomUUID(),
      fullName: "Test actor",
      email: "actor@example.test",
      roles: ["Warehouse Manager"],
      username: "actor",
      status: "ACTIVE",
      lastLoginAt: null,
      mustChangePassword: false,
    },
    status: "authenticated",
    isAuthenticated: true,
    impersonatedRole: null,
  });
});
afterEach(() => {
  cleanup();
  server.resetHandlers();
});
afterAll(() => server.close());

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      {/* The app mounts NuqsAdapter in providers; the sales range lives in the URL. */}
      <NuqsTestingAdapter>
        <AdminDashboardPage />
      </NuqsTestingAdapter>
    </QueryClientProvider>,
  );
}

// Widgets whose data exists only in the demo dataset (BE has no endpoint for them).
const MOCK_ONLY_WIDGETS = ["Cần xử lý ngay", "Hoạt động gần đây", "Hiệu suất kho hôm nay"];

describe("dashboard — no demo numbers against the real backend", () => {
  it("shows none of the mock-only widgets", async () => {
    renderPage();
    expect(screen.getByRole("heading", { name: DASHBOARD_LABELS.title })).toBeInTheDocument();
    await waitFor(() => expect(document.querySelector("[aria-busy]")).toBeNull());
    for (const title of MOCK_ONLY_WIDGETS) {
      expect(screen.queryByText(title)).not.toBeInTheDocument();
    }
    expect(screen.queryByRole("link", { name: /Xem tất cả|Xem chi tiết/ })).not.toBeInTheDocument();
    // The numbers of the former mock tiles are gone with their labels.
    expect(screen.queryByText("Vận đơn ngoại lệ")).not.toBeInTheDocument();
    expect(screen.queryByText("Pick cần chú ý")).not.toBeInTheDocument();
  });
});

// Flow audit round 3 (S4): the demo-only warehouse widgets described features the BE removed, so they are gone in
// mock mode too — the home page shows only blocks that read a real API, by permission.
describe("dashboard — mock mode has no demo-only widgets either", () => {
  it("shows none of the removed demo widgets; the purchasing proposals panel is gone with purchasing (BE 4A-8)", async () => {
    mockMode.isMock = true;
    renderPage();
    expect(screen.getByRole("heading", { name: DASHBOARD_LABELS.title })).toBeInTheDocument();
    await waitFor(() => expect(document.querySelector("[aria-busy]")).toBeNull());
    for (const title of MOCK_ONLY_WIDGETS) {
      expect(screen.queryByText(title)).not.toBeInTheDocument();
    }
    expect(screen.queryByText("Đề xuất nhập hàng")).not.toBeInTheDocument();
  });
});

describe("Việc của bạn theo hồ sơ công việc (HOP-DONG-API-1 §E2)", () => {
  const ok = (data: unknown) => HttpResponse.json({ success: true, data });
  const page = (totalElements: number) =>
    ok({
      items: [],
      page: 0,
      size: 1,
      totalElements,
      totalPages: 1,
      hasNext: false,
      hasPrevious: false,
    });
  const grant = (permissions: readonly string[]) =>
    server.use(
      http.get(url("/identity/me/permissions"), () =>
        ok({ roles: ["TEST"], permissions: [...permissions], dataScope: "ALL" }),
      ),
    );

  it("hồ sơ Kinh doanh: thẻ việc của Sale, không có dải KPI vận hành chung", async () => {
    grant(["sales-quotes:CREATE", "sales-quotes:READ", "sales-orders:READ"]);
    server.use(
      http.get(url("/quotes"), () => page(2)),
      http.get(url("/orders/delivery-failures/count"), () => ok({ count: 1 })),
    );
    renderPage();
    expect(
      await screen.findByRole("region", { name: WORK_QUEUE_LABELS.areas.quotes }),
    ).toBeInTheDocument();
    expect(
      await screen.findByRole("region", { name: WORK_QUEUE_LABELS.areas.afterSales }),
    ).toBeVisible();
    // "Đơn chờ xử lý" (DashboardKpis, sales-orders:READ) chỉ còn ở bố cục "Tất cả chức năng"
    expect(screen.queryByText(DASHBOARD_LABELS.ordersPending)).not.toBeInTheDocument();
  });

  it("hồ sơ Kho (chỉ khớp quyền xem sàn kho) → trang chủ là tổng quan sàn kho", async () => {
    grant(["reporting-warehouse-floor:VIEW_PAGE"]);
    renderPage();
    expect(await screen.findByText(WAREHOUSE_FLOOR_LABELS.noWarehouse)).toBeInTheDocument();
  });

  it("quản trị (khớp Kho và hồ sơ khác) → trang chủ đầy đủ, không có tổng quan sàn kho", async () => {
    grant(["reporting-warehouse-floor:VIEW_PAGE", "payment-receipts:CREATE", "sales-orders:READ"]);
    server.use(http.get(url("/orders"), () => page(5)));
    renderPage();
    expect(await screen.findByText(DASHBOARD_LABELS.ordersPending)).toBeInTheDocument();
    expect(screen.queryByText(WAREHOUSE_FLOOR_LABELS.noWarehouse)).not.toBeInTheDocument();
  });

  it("không khớp hồ sơ nào (Tất cả chức năng) → giữ bố cục cũ: dải KPI vận hành", async () => {
    grant(["sales-orders:READ"]);
    server.use(http.get(url("/orders"), () => page(5)));
    renderPage();
    expect(await screen.findByText(DASHBOARD_LABELS.ordersPending)).toBeInTheDocument();
    expect(
      screen.queryByRole("region", { name: WORK_QUEUE_LABELS.areas.afterSales }),
    ).not.toBeInTheDocument();
  });

  it("quản trị (quyền đặc trưng identity-rbac:APPROVE, không theo tên vai trò): trang quản trị, không có ô bán hàng", async () => {
    grant([
      "identity-rbac:APPROVE",
      "identity-rbac:READ",
      "identity-roles:READ",
      "identity-users:READ",
      "sales-orders:READ",
    ]);
    server.use(
      http.get(url("/identity/users"), ({ request }) => {
        const status = new URL(request.url).searchParams.get("status");
        return page(status === "LOCKED" ? 2 : status === "ACTIVE" ? 40 : 5);
      }),
      http.get(url("/identity/roles"), () => ok([{ code: "A" }, { code: "B" }, { code: "C" }])),
    );
    renderPage();
    const attention = await screen.findByRole("region", { name: ADMIN_HOME_LABELS.attention });
    expect(
      await within(attention).findByRole("link", {
        name: WORK_QUEUE_LABELS.openList(ADMIN_HOME_LABELS.lockedAccounts, "2"),
      }),
    ).toHaveAttribute("href", "/admin/users?status=LOCKED");
    const users = screen.getByRole("region", { name: ADMIN_HOME_LABELS.users });
    expect(
      await within(users).findByRole("link", {
        name: WORK_QUEUE_LABELS.openList(ADMIN_HOME_LABELS.usersDisabled, "5"),
      }),
    ).toHaveAttribute("href", "/admin/users?status=DISABLED");
    const roles = screen.getByRole("region", { name: ADMIN_HOME_LABELS.roles });
    expect(
      await within(roles).findByRole("link", {
        name: WORK_QUEUE_LABELS.openList(ADMIN_HOME_LABELS.roleCount, "3"),
      }),
    ).toHaveAttribute("href", "/admin/permissions");
    expect(
      await screen.findByText(ADMIN_HOME_LABELS.attentionCount("2"), { exact: false }),
    ).toBeVisible();
    // Không còn dải KPI vận hành / ô Sale, Kế toán của bố cục cũ
    expect(screen.queryByText(DASHBOARD_LABELS.ordersPending)).not.toBeInTheDocument();
  });

  it('quản trị khớp các hồ sơ công việc → khối "Xem việc như một vai trò" đổi trang chủ', async () => {
    grant([
      "identity-rbac:APPROVE",
      "identity-users:READ",
      "sales-quotes:CREATE",
      "sales-quote-price-approvals:APPROVE",
      "payment-receipts:CREATE",
    ]);
    server.use(http.get(url("/identity/users"), () => page(1)));
    renderPage();
    const viewAs = await screen.findByRole("region", { name: ADMIN_HOME_LABELS.viewAs });
    for (const name of ["Kinh doanh", "Quản lý kinh doanh", "Kế toán"])
      expect(within(viewAs).getByRole("button", { name })).toBeInTheDocument();
  });

  it("quản trị chọn một vai trò → trang việc của vai trò đó, nút về trang quản trị (không đổi menu)", async () => {
    grant([
      "identity-rbac:APPROVE",
      "identity-users:READ",
      "sales-quotes:CREATE",
      "sales-quotes:READ",
      "sales-orders:READ",
      // hai hồ sơ khớp → "Tất cả chức năng" → trang quản trị
      "payment-receipts:CREATE",
    ]);
    server.use(
      http.get(url("/identity/users"), () => page(1)),
      http.get(url("/quotes"), () => page(2)),
      http.get(url("/orders/delivery-failures/count"), () => ok({ count: 1 })),
    );
    renderPage();
    const viewAs = await screen.findByRole("region", { name: ADMIN_HOME_LABELS.viewAs });
    await userEvent.click(within(viewAs).getByRole("button", { name: "Kinh doanh" }));
    expect(
      await screen.findByRole("region", { name: WORK_QUEUE_LABELS.areas.quotes }),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: ADMIN_HOME_LABELS.backToAdmin }));
    expect(
      await screen.findByRole("region", { name: ADMIN_HOME_LABELS.users }),
    ).toBeInTheDocument();
  });

  it("thiếu quyền đặc trưng quản trị → không có trang quản trị dù đọc được người dùng", async () => {
    grant(["identity-users:READ", "sales-orders:READ"]);
    server.use(http.get(url("/orders"), () => page(5)));
    renderPage();
    expect(await screen.findByText(DASHBOARD_LABELS.ordersPending)).toBeInTheDocument();
    expect(
      screen.queryByRole("region", { name: ADMIN_HOME_LABELS.attention }),
    ).not.toBeInTheDocument();
  });

  it("kho (Tất cả chức năng, không quản trị): thẻ việc kho thay dải KPI cũ, không có doanh số", async () => {
    grant([
      REPORTING_READ_PERMISSION,
      "procurement-goods-receipts:READ",
      "procurement-goods-receipts:UPDATE",
      "fulfillment-shipments:READ",
      "fulfillment-dispatch:UPDATE",
    ]);
    server.use(
      http.get(url("/goods-receipts"), () => page(2)),
      http.get(url("/goods-receipts/returns"), () => page(0)),
      http.get(url("/fulfillment/loads"), () => page(1)),
    );
    renderPage();
    const receiving = await screen.findByRole("region", {
      name: WORK_QUEUE_LABELS.areas.receiving,
    });
    expect(
      await within(receiving).findByRole("link", {
        name: WORK_QUEUE_LABELS.openList(WORK_QUEUE_LABELS.rows.receiptsDraft, "2"),
      }),
    ).toHaveAttribute("href", "/admin/receipts?status=Draft");
    expect(
      await screen.findByRole("region", { name: WORK_QUEUE_LABELS.areas.dispatch }),
    ).toBeInTheDocument();
    // Soát luồng L11: doanh số không phải việc của kho / sản xuất
    expect(
      screen.queryByRole("region", { name: MANAGER_HOME_LABELS.title }),
    ).not.toBeInTheDocument();
  });

  it("hồ sơ Quản lý kinh doanh: dưới phần việc là tình hình kinh doanh, không có Top 10 SKU và đơn theo trạng thái", async () => {
    grant(["sales-quote-price-approvals:APPROVE", REPORTING_READ_PERMISSION]);
    const totals = { ordersCount: 0, revenue: 0, averageOrderValue: 0 };
    server.use(
      http.get(url("/quotes/price-reviews"), () => page(0)),
      http.get(url("/reports/sales-daily"), () => ok([])),
      http.get(url("/reports/summary"), () =>
        ok({
          from: "2026-12-01",
          to: "2026-12-25",
          previousFrom: "2026-11-06",
          previousTo: "2026-11-30",
          currency: "VND",
          current: totals,
          previous: totals,
        }),
      ),
    );
    renderPage();
    // Nạp riêng (`next/dynamic`): lần đầu trong test phải dịch cả ba báo cáo
    const figures = await screen.findByRole(
      "region",
      { name: MANAGER_HOME_LABELS.title },
      { timeout: 15_000 },
    );
    expect(await within(figures).findByText(MANAGER_HOME_LABELS.revenue)).toBeVisible();
    expect(screen.queryByText(REPORTING_LABELS.topTitle)).not.toBeInTheDocument();
    expect(screen.queryByText(REPORTING_LABELS.statusTitle)).not.toBeInTheDocument();
  }, 20_000);

  it("hồ sơ Kho (chỉ khớp quyền xem sàn kho) → trang chủ có tổng quan sàn kho", async () => {
    grant(["reporting-warehouse-floor:VIEW_PAGE"]);
    renderPage();
    expect(await screen.findByText(WAREHOUSE_FLOOR_LABELS.noWarehouse)).toBeInTheDocument();
  });

  it("khớp Kho và hồ sơ khác → trang chủ đầy đủ, không có tổng quan sàn kho", async () => {
    grant(["reporting-warehouse-floor:VIEW_PAGE", "payment-receipts:CREATE", "sales-orders:READ"]);
    server.use(http.get(url("/orders"), () => page(5)));
    renderPage();
    expect(await screen.findByText(DASHBOARD_LABELS.ordersPending)).toBeInTheDocument();
    expect(screen.queryByText(WAREHOUSE_FLOOR_LABELS.noWarehouse)).not.toBeInTheDocument();
  });
});
