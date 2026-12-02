import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { DASHBOARD_LABELS, WORK_QUEUE_LABELS } from "@/constants/dashboard";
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

describe("dashboard — mock mode keeps its demo widgets", () => {
  it("shows every widget; the purchasing proposals panel is gone with purchasing (BE 4A-8)", async () => {
    mockMode.isMock = true;
    renderPage();
    for (const title of MOCK_ONLY_WIDGETS) {
      expect(await screen.findByText(title)).toBeInTheDocument();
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
      await screen.findByRole("region", { name: WORK_QUEUE_LABELS.cards.quotesToContinue }),
    ).toBeInTheDocument();
    expect(screen.getByRole("region", { name: WORK_QUEUE_LABELS.cards.afterSales })).toBeVisible();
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
      screen.queryByRole("region", { name: WORK_QUEUE_LABELS.cards.afterSales }),
    ).not.toBeInTheDocument();
  });
});
