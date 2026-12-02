import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  ADMIN_ROUTES,
  CANCELLATION_REQUEST_LABELS,
  DESIGN_QUOTE_REQUEST_LABELS,
  NAV_GROUP_LABELS,
  UI_LABELS,
} from "@/constants";
import { CYCLE_COUNT_LABELS } from "@/constants/cycle-count";
import { NAV_ITEM_LABELS } from "@/constants/labels-nav";
import { INVENTORY_LABELS, INVENTORY_ROUTES } from "@/constants/inventory";
import { QUARANTINE_LABELS } from "@/constants/quarantine";
import { RETURN_LABELS, RETURN_RECEIPT_LABELS } from "@/constants/labels-return";
import { RETURN_ROUTES, RMA_PERMISSIONS, RMA_RESOLUTION_PERMISSIONS } from "@/constants/returns";
import {
  CANCELLATION_REQUEST_PERMISSIONS,
  ATTRIBUTE_PERMISSIONS,
  CONSOLIDATION_SETTING_PERMISSIONS,
  FREIGHT_BUDGET_SETTING_PERMISSIONS,
  FREIGHT_OVERRUN_PERMISSIONS,
  FREIGHT_REPORT_PERMISSIONS,
  CYCLE_COUNT_PERMISSIONS,
  GOODS_RECEIPT_PERMISSIONS,
  CREDIT_HOLD_PERMISSIONS,
  CUSTOMER_PERMISSIONS,
  FULFILLMENT_PICKING_PERMISSIONS,
  FULFILLMENT_PICK_PERMISSIONS,
  FULFILLMENT_TASK_ASSIGNMENT_PERMISSIONS,
  IDENTITY_PERMISSIONS,
  INVENTORY_ITEM_PERMISSIONS,
  INVENTORY_OVERVIEW_PERMISSIONS,
  LOAD_PLAN_PERMISSIONS,
  ORDER_PERMISSIONS,
  PRODUCT_PERMISSIONS,
  PRODUCT_TAXONOMY_PERMISSIONS,
  SHIPMENT_PERMISSIONS,
  STOCK_PACKAGE_PERMISSIONS,
  VEHICLE_TYPE_PERMISSIONS,
} from "@/constants/permissions";

import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";
import { useAuthStore } from "@/lib/auth/auth-store";
import { meKeys } from "@/lib/auth/me-permissions";
import { ROLE_PERMISSIONS } from "@/test/api-screen";

import {
  NAV_GROUPS,
  buildBreadcrumbItems,
  findActiveNavHref,
  useCanSeeNavItem,
  visibleNavGroups,
} from "./BackofficeShell";

import type { PermissionCode } from "@/lib/auth/me-permissions";

const mockMode = vi.hoisted(() => ({ isMock: false }));
vi.mock("@/providers/app-providers", () => ({ useIsMock: () => mockMode.isMock }));

function Navigation() {
  const canSee = useCanSeeNavItem();
  return (
    <nav>
      {NAV_GROUPS.flatMap((group) => group.items)
        .filter(canSee)
        .map((item) => (
          <a key={item.href} href={item.href}>
            {item.label}
          </a>
        ))}
    </nav>
  );
}
let client: QueryClient;
beforeEach(() => {
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  useAuthStore.getState().login(
    {
      userId: "nav-user",
      username: "staff",
      fullName: null,
      email: "staff@example.com",
      roles: ["ROLE_SYSTEM_ADMIN"],
      status: "ACTIVE",
      lastLoginAt: null,
      mustChangePassword: false,
    },
    false,
  );
});
afterEach(() => {
  cleanup();
  client.clear();
  useAuthStore.getState().logout(false);
  vi.restoreAllMocks();
});
const mount = () =>
  render(
    <QueryClientProvider client={client}>
      <Navigation />
    </QueryClientProvider>,
  );

describe("declared navigation permissions", () => {
  it("does not flash gated navigation while unresolved; ungated items remain visible", async () => {
    vi.spyOn(api, "get").mockResolvedValue({
      data: { roles: [], permissions: [CUSTOMER_PERMISSIONS.viewPage], dataScope: "ALL" },
    });
    mount();
    for (const name of ["Khách hàng", "Đơn hàng", "Phân quyền"])
      expect(screen.queryByRole("link", { name })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Việc của bạn" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Sản phẩm & SKU" })).not.toBeInTheDocument();
    expect(await screen.findByRole("link", { name: "Khách hàng" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Đơn hàng" })).not.toBeInTheDocument();
  });
  it("query errors hide required entries without hiding ungated entries", async () => {
    vi.spyOn(api, "get").mockRejectedValue(new ApiError(503, "UNAVAILABLE", "Unavailable"));
    mount();
    await waitFor(() =>
      expect(
        client.getQueryState(
          meKeys.sessionPermissions("nav-user", useAuthStore.getState().authorizationVersion),
        )?.status,
      ).toBe("error"),
    );
    expect(screen.queryByRole("link", { name: "Khách hàng" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Việc của bạn" })).toBeInTheDocument();
  });
  it.each([
    // Gộp "Hồ sơ hàng tồn" (2026-12): cổng là VIEW_PAGE của inventory-inventory-items, không phải quyền đọc tồn
    ["inventory-items VIEW_PAGE", [INVENTORY_ITEM_PERMISSIONS.viewPage], true],
    ["stock READ only", [INVENTORY_OVERVIEW_PERMISSIONS.stockRead], false],
  ] as const)("inventory overview menu with %s → visible: %s", async (_, permissions, visible) => {
    vi.spyOn(api, "get").mockResolvedValue({
      data: {
        roles: [],
        permissions: [...permissions, IDENTITY_PERMISSIONS.rbacRead],
        dataScope: "ALL",
      },
    });
    mount();
    // Wait for the permission answer (the RBAC entry appears), then check the overview entry.
    expect(await screen.findByRole("link", { name: "Phân quyền" })).toBeInTheDocument();
    const link = screen.queryByRole("link", { name: INVENTORY_LABELS.overviewTitle });
    expect(link !== null).toBe(visible);
  });
  // HOP-DONG-API-1 §E1/§B1: mục cây danh mục dành cho người tạo / sửa được (product-taxonomy), không cho người chỉ xem
  it("brands & categories need product-products:VIEW_PAGE and a product-taxonomy write code", async () => {
    vi.spyOn(api, "get").mockResolvedValue({
      data: {
        roles: [],
        permissions: [PRODUCT_PERMISSIONS.viewPage, PRODUCT_TAXONOMY_PERMISSIONS.update],
        dataScope: "ALL",
      },
    });
    mount();
    expect(screen.queryByRole("link", { name: "Thương hiệu & danh mục" })).not.toBeInTheDocument();
    expect(await screen.findByRole("link", { name: "Thương hiệu & danh mục" })).toHaveAttribute(
      "href",
      "/admin/taxonomy",
    );
    expect(screen.queryByRole("link", { name: "Từ điển thuộc tính" })).not.toBeInTheDocument();
  });
  it("product-products:VIEW_PAGE alone (Sale: sửa sản phẩm, không sửa cây danh mục) → no brands & categories entry", async () => {
    vi.spyOn(api, "get").mockResolvedValue({
      data: { roles: [], permissions: [PRODUCT_PERMISSIONS.viewPage], dataScope: "ALL" },
    });
    mount();
    expect(await screen.findByRole("link", { name: "Sản phẩm & SKU" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Thương hiệu & danh mục" })).not.toBeInTheDocument();
  });
  it.each([
    [
      "fulfillment-picking:READ (NV kho / quản lý kho)",
      [FULFILLMENT_PICKING_PERMISSIONS.read],
      true,
    ],
    [
      // Không có fulfillment-picking nhưng có Lấy hàng → vẫn thấy tab (Lấy hàng cũng trong tab theo kho)
      "điều phối (pick-lists + task-assignment, không có fulfillment-picking)",
      [
        ...Object.values(FULFILLMENT_PICK_PERMISSIONS),
        FULFILLMENT_TASK_ASSIGNMENT_PERMISSIONS.update,
      ],
      true,
    ],
    ["không có quyền màn nào trong kho", [], false],
  ] as const)(
    "Trả hàng về kệ (trong tab theo kho) với %s → tab Kho hiện: %s",
    async (_, permissions, visible) => {
      vi.spyOn(api, "get").mockResolvedValue({
        data: {
          roles: [],
          permissions: [...permissions, IDENTITY_PERMISSIONS.rbacRead],
          dataScope: "ALL",
        },
      });
      mount();
      expect(await screen.findByRole("link", { name: "Phân quyền" })).toBeInTheDocument();
      // Màn đã vào tab theo kho (spec 2026-11-22): không còn item riêng ngoài tab
      expect(screen.queryByRole("link", { name: "Trả hàng về kệ" })).toBeNull();
      const tab = screen.queryByRole("link", { name: "Kho" });
      expect(tab !== null).toBe(visible);
      if (tab) expect(tab).toHaveAttribute("href", ADMIN_ROUTES.warehouseMap.root);
    },
  );
  it.each([
    ["cycle-counts:VIEW_PAGE", [CYCLE_COUNT_PERMISSIONS.viewPage], true],
    ["cycle-counts:READ alone", [CYCLE_COUNT_PERMISSIONS.read], false],
    ["cycle-counts:UPDATE alone", [CYCLE_COUNT_PERMISSIONS.update], false],
  ] as const)(
    "kiểm kê (trong tab theo kho) with %s → tab Kho visible: %s",
    async (_, permissions, visible) => {
      vi.spyOn(api, "get").mockResolvedValue({
        data: {
          roles: [],
          permissions: [...permissions, IDENTITY_PERMISSIONS.rbacRead],
          dataScope: "ALL",
        },
      });
      mount();
      expect(await screen.findByRole("link", { name: "Phân quyền" })).toBeInTheDocument();
      // Kiểm kê đã vào tab theo kho (spec 2026-11-22): không còn mục riêng ở nhóm Tồn kho
      expect(screen.queryByRole("link", { name: CYCLE_COUNT_LABELS.title })).toBeNull();
      const tab = screen.queryByRole("link", { name: "Kho" });
      expect(tab !== null).toBe(visible);
      if (tab) expect(tab).toHaveAttribute("href", ADMIN_ROUTES.warehouseMap.root);
    },
  );
  it.each([
    ["stock-packages:UPDATE (warehouse manager)", [STOCK_PACKAGE_PERMISSIONS.update], true],
    [
      "stock-packages:READ + CREATE (warehouse staff)",
      [
        STOCK_PACKAGE_PERMISSIONS.viewPage,
        STOCK_PACKAGE_PERMISSIONS.read,
        STOCK_PACKAGE_PERMISSIONS.create,
      ],
      false,
    ],
  ] as const)("cách ly thùng menu with %s → visible: %s", async (_, permissions, visible) => {
    vi.spyOn(api, "get").mockResolvedValue({
      data: {
        roles: [],
        permissions: [...permissions, IDENTITY_PERMISSIONS.rbacRead],
        dataScope: "ALL",
      },
    });
    mount();
    expect(await screen.findByRole("link", { name: "Phân quyền" })).toBeInTheDocument();
    const link = screen.queryByRole("link", { name: QUARANTINE_LABELS.title });
    expect(link !== null).toBe(visible);
    if (link) expect(link).toHaveAttribute("href", INVENTORY_ROUTES.quarantine);
  });
  it("Tổng quan tồn kho (gộp Hồ sơ hàng tồn) theo inventory-inventory-items:VIEW_PAGE", async () => {
    vi.spyOn(api, "get").mockResolvedValue({
      data: { roles: [], permissions: [INVENTORY_ITEM_PERMISSIONS.viewPage], dataScope: "ALL" },
    });
    mount();
    expect(
      await screen.findByRole("link", { name: INVENTORY_LABELS.overviewTitle }),
    ).toHaveAttribute("href", "/admin/inventory");
    expect(screen.queryByRole("link", { name: "Hồ sơ hàng tồn" })).not.toBeInTheDocument();
  });
  it("Products requires product-products:VIEW_PAGE, not merely a signed-in session", async () => {
    vi.spyOn(api, "get").mockResolvedValue({
      data: { roles: [], permissions: [PRODUCT_PERMISSIONS.viewPage], dataScope: "ALL" },
    });
    mount();
    expect(await screen.findByRole("link", { name: "Sản phẩm & SKU" })).toBeInTheDocument();

    cleanup();
    client.clear();
    vi.spyOn(api, "get").mockResolvedValue({
      data: { roles: [], permissions: [PRODUCT_PERMISSIONS.read], dataScope: "ALL" },
    });
    mount();
    await waitFor(() =>
      expect(
        client.getQueryState(
          meKeys.sessionPermissions("nav-user", useAuthStore.getState().authorizationVersion),
        )?.status,
      ).toBe("success"),
    );
    expect(screen.queryByRole("link", { name: "Sản phẩm & SKU" })).not.toBeInTheDocument();
  });
  it("read-only RBAC navigation uses the real backend READ capability", async () => {
    vi.spyOn(api, "get").mockResolvedValue({
      data: { roles: [], permissions: [IDENTITY_PERMISSIONS.rbacRead], dataScope: "ALL" },
    });
    mount();
    expect(await screen.findByRole("link", { name: "Phân quyền" })).toBeInTheDocument();
  });
  it("Người dùng theo identity-users:READ, không theo quyền Phân quyền (SCRUM-458)", async () => {
    vi.spyOn(api, "get").mockResolvedValue({
      data: { roles: [], permissions: [IDENTITY_PERMISSIONS.usersRead], dataScope: "ALL" },
    });
    mount();
    expect(screen.queryByRole("link", { name: "Người dùng" })).not.toBeInTheDocument();
    expect(await screen.findByRole("link", { name: "Người dùng" })).toHaveAttribute(
      "href",
      "/admin/users",
    );
    expect(screen.queryByRole("link", { name: "Phân quyền" })).not.toBeInTheDocument();
  });
  it("chỉ có quyền Phân quyền thì không thấy menu Người dùng", async () => {
    vi.spyOn(api, "get").mockResolvedValue({
      data: { roles: [], permissions: [IDENTITY_PERMISSIONS.rbacRead], dataScope: "ALL" },
    });
    mount();
    expect(await screen.findByRole("link", { name: "Phân quyền" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Người dùng" })).not.toBeInTheDocument();
  });
  it("giao cho hãng (Lô giao, Chuyến xe) nối BE thật theo quyền xem màn, không còn chỉ-mock", async () => {
    vi.spyOn(api, "get").mockResolvedValue({
      data: { roles: [], permissions: [SHIPMENT_PERMISSIONS.viewPage], dataScope: "ALL" },
    });
    mockMode.isMock = false;
    mount();
    expect(await screen.findByRole("link", { name: "Lô giao" })).toHaveAttribute(
      "href",
      "/admin/shipments",
    );
    expect(screen.getByRole("link", { name: "Chuyến xe" })).toHaveAttribute("href", "/admin/loads");
    // Kế hoạch xếp xe có resource quyền riêng: quyền xem màn giao hàng không đủ
    expect(screen.queryByRole("link", { name: "Kế hoạch xếp xe" })).not.toBeInTheDocument();
  });
  it("Kế hoạch xếp xe theo fulfillment-load-plans:VIEW_PAGE (BE PR #161)", async () => {
    vi.spyOn(api, "get").mockResolvedValue({
      data: { roles: [], permissions: [LOAD_PLAN_PERMISSIONS.viewPage], dataScope: "ALL" },
    });
    mockMode.isMock = false;
    mount();
    expect(screen.queryByRole("link", { name: "Kế hoạch xếp xe" })).not.toBeInTheDocument();
    expect(await screen.findByRole("link", { name: "Kế hoạch xếp xe" })).toHaveAttribute(
      "href",
      "/admin/load-plans",
    );
    expect(screen.queryByRole("link", { name: "Chuyến xe" })).not.toBeInTheDocument();
  });
  it("thiếu quyền xem màn giao hàng → ẩn Lô giao và Chuyến xe", async () => {
    vi.spyOn(api, "get").mockResolvedValue({
      data: { roles: [], permissions: [], dataScope: "ALL" },
    });
    mockMode.isMock = false;
    mount();
    expect(await screen.findByRole("link", { name: "Việc của bạn" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Lô giao" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Chuyến xe" })).not.toBeInTheDocument();
  });
  // Phí vận chuyển theo ngân sách xe (HOP-DONG-API §5.2 Menu): mỗi mục theo đúng mã của BE V20270203000130
  it.each([
    [
      "duyệt vượt ngân sách theo fulfillment-freight-overruns:READ",
      [FREIGHT_OVERRUN_PERMISSIONS.read],
      NAV_ITEM_LABELS.freightOverruns,
      ADMIN_ROUTES.freightOverruns.list,
    ],
    [
      "tham số vận chuyển với quyền đọc ngân sách (Sale)",
      [FREIGHT_BUDGET_SETTING_PERMISSIONS.read],
      NAV_ITEM_LABELS.freightSettings,
      ADMIN_ROUTES.freightSettings,
    ],
    [
      "tham số vận chuyển với quyền đọc công tắc ghép đơn (lập kế hoạch xếp xe)",
      [CONSOLIDATION_SETTING_PERMISSIONS.read],
      NAV_ITEM_LABELS.freightSettings,
      ADMIN_ROUTES.freightSettings,
    ],
    [
      "lãi lỗ vận chuyển theo VIEW_PAGE + READ",
      [FREIGHT_REPORT_PERMISSIONS.viewPage, FREIGHT_REPORT_PERMISSIONS.read],
      NAV_ITEM_LABELS.freightPnl,
      ADMIN_ROUTES.reports.freightPnl,
    ],
  ])("%s", async (_name, permissions, label, href) => {
    vi.spyOn(api, "get").mockResolvedValue({
      data: { roles: [], permissions, dataScope: "ALL" },
    });
    mount();
    expect(await screen.findByRole("link", { name: label })).toHaveAttribute("href", href);
  });
  it("thiếu quyền phí vận chuyển → không có ba mục; chỉ VIEW_PAGE báo cáo (thiếu READ) cũng ẩn", async () => {
    vi.spyOn(api, "get").mockResolvedValue({
      data: { roles: [], permissions: [FREIGHT_REPORT_PERMISSIONS.viewPage], dataScope: "ALL" },
    });
    mount();
    expect(await screen.findByRole("link", { name: "Việc của bạn" })).toBeInTheDocument();
    for (const label of [
      NAV_ITEM_LABELS.freightOverruns,
      NAV_ITEM_LABELS.freightSettings,
      NAV_ITEM_LABELS.freightPnl,
    ])
      expect(screen.queryByRole("link", { name: label })).not.toBeInTheDocument();
  });
  it("Loại xe theo fulfillment-vehicle-types:VIEW_PAGE (BE PR #153)", async () => {
    vi.spyOn(api, "get").mockResolvedValue({
      data: { roles: [], permissions: [VEHICLE_TYPE_PERMISSIONS.viewPage], dataScope: "ALL" },
    });
    mount();
    expect(screen.queryByRole("link", { name: "Loại xe" })).not.toBeInTheDocument();
    expect(await screen.findByRole("link", { name: "Loại xe" })).toHaveAttribute(
      "href",
      "/admin/vehicle-types",
    );
  });
  it("quyền xem màn giao hàng không đủ để thấy Loại xe (resource riêng)", async () => {
    vi.spyOn(api, "get").mockResolvedValue({
      data: { roles: [], permissions: [SHIPMENT_PERMISSIONS.viewPage], dataScope: "ALL" },
    });
    mount();
    expect(await screen.findByRole("link", { name: "Chuyến xe" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Loại xe" })).not.toBeInTheDocument();
  });
  it("Đề xuất nhập hàng, Nhà cung cấp, Đơn đặt NCC, Xưởng in, Chuyển kho, Cảnh báo tồn kho đã ra khỏi menu, kể cả ở mock", async () => {
    vi.spyOn(api, "get").mockResolvedValue({
      data: { roles: [], permissions: [], dataScope: "ALL" },
    });
    mockMode.isMock = true;
    mount();
    expect(await screen.findByRole("link", { name: "Việc của bạn" })).toBeInTheDocument();
    for (const name of [
      "Đề xuất nhập hàng",
      "Nhà cung cấp",
      "Đơn đặt NCC",
      "Xưởng in",
      "Chuyển kho liên kho",
      "Cảnh báo tồn kho",
    ])
      expect(screen.queryByRole("link", { name })).not.toBeInTheDocument();
    mockMode.isMock = false;
  });
  it("Hoá đơn NCC (module 04, đã ra khỏi phạm vi) không còn trên menu, kể cả ở mock", async () => {
    vi.spyOn(api, "get").mockResolvedValue({
      data: { roles: [], permissions: [], dataScope: "ALL" },
    });
    mockMode.isMock = true;
    mount();
    expect(await screen.findByRole("link", { name: "Việc của bạn" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Hoá đơn NCC" })).not.toBeInTheDocument();
    mockMode.isMock = false;
  });
  it("Từ điển thuộc tính theo quyền xem trang product-attributes và dẫn tới màn thật, không phải màn dữ liệu mẫu", async () => {
    vi.spyOn(api, "get").mockResolvedValue({
      data: { roles: [], permissions: [ATTRIBUTE_PERMISSIONS.viewPage], dataScope: "ALL" },
    });
    mount();
    const link = await screen.findByRole("link", { name: "Từ điển thuộc tính" });
    expect(link).toHaveAttribute("href", "/admin/attributes");
    expect(screen.queryByRole("link", { name: "Thuộc tính biến thể" })).not.toBeInTheDocument();
  });
  it("không có quyền xem trang product-attributes thì ẩn Từ điển thuộc tính", async () => {
    vi.spyOn(api, "get").mockResolvedValue({
      data: { roles: [], permissions: [], dataScope: "ALL" },
    });
    mount();
    await screen.findByRole("link", { name: "Việc của bạn" });
    await waitFor(() =>
      expect(screen.queryByRole("link", { name: "Từ điển thuộc tính" })).not.toBeInTheDocument(),
    );
  });
});

describe("credit hold navigation — gate bằng quyền credit hold, không phụ thuộc trang Đơn hàng", () => {
  const CREDIT_LABEL = UI_LABELS.order.creditHoldsTitle;
  const ORDERS_LABEL = "Đơn hàng";

  function mountWith(permissions: readonly PermissionCode[]) {
    vi.spyOn(api, "get").mockResolvedValue({
      data: { roles: [], permissions, dataScope: "ALL" },
    });
    mount();
  }

  it("A/B. chỉ có credit-hold VIEW_PAGE (ACCOUNTANT) → thấy mục hàng đợi, KHÔNG thấy 'Đơn hàng'", async () => {
    mountWith([CREDIT_HOLD_PERMISSIONS.viewPage, CREDIT_HOLD_PERMISSIONS.approve]);

    const link = await screen.findByRole("link", { name: CREDIT_LABEL });
    expect(link).toHaveAttribute("href", ADMIN_ROUTES.orders.creditHolds);
    expect(screen.queryByRole("link", { name: ORDERS_LABEL })).not.toBeInTheDocument();
  });

  it("C. có cả hai quyền → thấy cả 'Đơn hàng' lẫn mục hàng đợi, mỗi mục một lần", async () => {
    mountWith([ORDER_PERMISSIONS.viewPage, CREDIT_HOLD_PERMISSIONS.viewPage]);

    expect(await screen.findByRole("link", { name: CREDIT_LABEL })).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: ORDERS_LABEL })).toHaveLength(1);
    expect(screen.getAllByRole("link", { name: CREDIT_LABEL })).toHaveLength(1);
  });

  it("D. không có credit-hold VIEW_PAGE (chỉ quyền đơn) → không có mục hàng đợi", async () => {
    mountWith([ORDER_PERMISSIONS.viewPage, ORDER_PERMISSIONS.read]);

    expect(await screen.findByRole("link", { name: ORDERS_LABEL })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: CREDIT_LABEL })).not.toBeInTheDocument();
  });

  it("mục đang mở: khớp dài nhất — trang hàng đợi không sáng kèm 'Đơn hàng'", () => {
    const items = NAV_GROUPS.flatMap((group) => group.items);
    expect(findActiveNavHref(ADMIN_ROUTES.orders.creditHolds, items)).toBe(
      ADMIN_ROUTES.orders.creditHolds,
    );
    expect(findActiveNavHref(ADMIN_ROUTES.orders.detail("o-1"), items)).toBe(
      ADMIN_ROUTES.orders.list,
    );
    expect(findActiveNavHref(ADMIN_ROUTES.home, items)).toBe(ADMIN_ROUTES.home);
    // Không thấy mục hàng đợi → khớp trong các mục được thấy (trang tự chặn nếu thiếu quyền)
    const ordersOnly = items.filter((item) => item.href !== ADMIN_ROUTES.orders.creditHolds);
    expect(findActiveNavHref(ADMIN_ROUTES.orders.creditHolds, ordersOnly)).toBe(
      ADMIN_ROUTES.orders.list,
    );
  });

  it("route con / anh em sáng đúng mục: chi tiết yêu cầu dự án và vòng duyệt, breadcrumb theo mục", () => {
    const items = NAV_GROUPS.flatMap((group) => group.items);
    expect(
      findActiveNavHref(ADMIN_ROUTES.designProjectQuoteRequests.detail("q-1", "c-1"), items),
    ).toBe(ADMIN_ROUTES.designProjectQuoteRequests.list);
    // Một mục duy nhất cho màn yêu cầu báo giá (không còn mục đơn lẻ trùng màn)
    expect(
      items
        .filter((item) => item.label === DESIGN_QUOTE_REQUEST_LABELS.navLabel)
        .map((item) => item.href),
    ).toEqual([ADMIN_ROUTES.designProjectQuoteRequests.list]);
    expect(findActiveNavHref(ADMIN_ROUTES.designReviewRounds.detail("r-1"), items)).toBe(
      ADMIN_ROUTES.designReviewRounds.list,
    );
    expect(buildBreadcrumbItems(ADMIN_ROUTES.designProjectQuoteRequests.list)).toEqual([
      { label: "Trang quản trị", href: ADMIN_ROUTES.home },
      { label: DESIGN_QUOTE_REQUEST_LABELS.navLabel, href: undefined },
    ]);
    expect(buildBreadcrumbItems(ADMIN_ROUTES.designReviewRounds.list)).toEqual([
      { label: "Trang quản trị", href: ADMIN_ROUTES.home },
      { label: "Duyệt thiết kế", href: undefined },
    ]);
  });

  it("breadcrumb hàng đợi cho ACCOUNTANT không dẫn qua 'Đơn hàng' (trang bị chặn)", () => {
    const accountantCanSee = (item: { permission?: PermissionCode }) =>
      !item.permission || item.permission === CREDIT_HOLD_PERMISSIONS.viewPage;
    expect(buildBreadcrumbItems(ADMIN_ROUTES.orders.creditHolds, accountantCanSee)).toEqual([
      { label: "Trang quản trị", href: ADMIN_ROUTES.home },
      { label: CREDIT_LABEL, href: undefined },
    ]);
  });

  it("nhóm chỉ còn mục bị ẩn thì bỏ cả nhóm; mục hàng đợi chỉ cần quyền của chính nó", () => {
    const creditOnly = (item: { permission?: PermissionCode }) =>
      item.permission === CREDIT_HOLD_PERMISSIONS.viewPage;
    const groups = visibleNavGroups(creditOnly);
    expect(groups.map((group) => group.items.map((item) => item.href))).toEqual([
      [ADMIN_ROUTES.orders.creditHolds],
    ]);
    expect(groups.every((group) => group.items.length > 0)).toBe(true);
  });
});

describe("pipeline hiển thị + mục đang mở (một tập mục được thấy)", () => {
  /** Chạy đúng pipeline của sidebar: quyền → nhóm được thấy → mục đang mở. */
  function ActiveProbe({ pathname }: { pathname: string }) {
    const canSee = useCanSeeNavItem();
    const groups = visibleNavGroups(canSee);
    const active = findActiveNavHref(
      pathname,
      groups.flatMap((group) => group.items),
    );
    return (
      <>
        <output aria-label="active">{active ?? "none"}</output>
        <output aria-label="visible">
          {groups.flatMap((group) => group.items.map((item) => item.href)).join(" ")}
        </output>
      </>
    );
  }

  function probe(pathname: string, permissions: string[]) {
    vi.spyOn(api, "get").mockResolvedValue({
      data: { roles: [], permissions, dataScope: "ALL" },
    });
    render(
      <QueryClientProvider client={client}>
        <ActiveProbe pathname={pathname} />
      </QueryClientProvider>,
    );
  }

  const SHIPMENT_DETAIL = ADMIN_ROUTES.shipments.detail("trip-1");

  afterEach(() => {
    mockMode.isMock = false;
  });

  it("thiếu quyền của mục → ẩn, không sáng dù đang ở route của nó", async () => {
    mockMode.isMock = true;
    probe(SHIPMENT_DETAIL, [ORDER_PERMISSIONS.viewPage]);
    await waitFor(() =>
      expect(screen.getByLabelText("visible")).toHaveTextContent(ADMIN_ROUTES.orders.list),
    );
    expect(screen.getByLabelText("visible")).not.toHaveTextContent(ADMIN_ROUTES.shipments.list);
    expect(screen.getByLabelText("active")).toHaveTextContent("none");
  });
});

describe("hàng đợi yêu cầu huỷ — gate bằng sales-order-cancellations:READ (resource không có VIEW_PAGE)", () => {
  const LABEL = CANCELLATION_REQUEST_LABELS.title;

  function mountWith(permissions: readonly PermissionCode[]) {
    vi.spyOn(api, "get").mockResolvedValue({
      data: { roles: [], permissions, dataScope: "ALL" },
    });
    mount();
  }

  it("có …:READ (Sale) → thấy mục hàng đợi, trỏ đúng route; 'Đơn hàng' vẫn một mục", async () => {
    mountWith([ORDER_PERMISSIONS.viewPage, CANCELLATION_REQUEST_PERMISSIONS.read]);
    const link = await screen.findByRole("link", { name: LABEL });
    expect(link).toHaveAttribute("href", ADMIN_ROUTES.orders.cancellationRequests);
    expect(screen.getAllByRole("link", { name: "Đơn hàng" })).toHaveLength(1);
  });

  it("chỉ có quyền đơn (Kế toán đọc đơn) hoặc …:UPDATE không kèm READ → KHÔNG có mục hàng đợi", async () => {
    mountWith([ORDER_PERMISSIONS.viewPage, ORDER_PERMISSIONS.read, ORDER_PERMISSIONS.cancel]);
    expect(await screen.findByRole("link", { name: "Đơn hàng" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: LABEL })).not.toBeInTheDocument();
  });

  it("mục đang mở: khớp dài nhất — trang hàng đợi không sáng kèm 'Đơn hàng'", () => {
    const items = NAV_GROUPS.flatMap((group) => group.items);
    expect(findActiveNavHref(ADMIN_ROUTES.orders.cancellationRequests, items)).toBe(
      ADMIN_ROUTES.orders.cancellationRequests,
    );
  });
});

describe("trả hàng (WF-05 BO-16) — theo seed BE sales-rmas / sales-rma-resolutions / procurement-goods-receipts", () => {
  function mountWith(permissions: readonly PermissionCode[]) {
    vi.spyOn(api, "get").mockResolvedValue({
      data: { roles: [], permissions, dataScope: "ALL" },
    });
    mount();
  }

  it("Sale: thấy 'Trả hàng', không thấy mục Kế toán và phiếu nhập hàng hoàn", async () => {
    mountWith([...Object.values(RMA_PERMISSIONS), RMA_RESOLUTION_PERMISSIONS.propose]);
    expect(await screen.findByRole("link", { name: RETURN_LABELS.navLabel })).toHaveAttribute(
      "href",
      RETURN_ROUTES.list,
    );
    expect(
      screen.queryByRole("link", { name: RETURN_RECEIPT_LABELS.navLabel }),
    ).not.toBeInTheDocument();
  });

  it("Kế toán (sales-rmas:VIEW_PAGE) vào 'Trả hàng' để mở tab cần hoá đơn điều chỉnh", async () => {
    mountWith([RMA_PERMISSIONS.viewPage, RMA_PERMISSIONS.read, RMA_RESOLUTION_PERMISSIONS.approve]);
    expect(await screen.findByRole("link", { name: RETURN_LABELS.navLabel })).toBeInTheDocument();
  });

  it("Kho: thấy 'Nhập hàng hoàn' theo quyền phiếu nhận, không thấy 'Trả hàng' (chỉ VIEW_PAGE + READ)", async () => {
    mountWith([GOODS_RECEIPT_PERMISSIONS.viewPage, RMA_PERMISSIONS.viewPage, RMA_PERMISSIONS.read]);
    expect(
      await screen.findByRole("link", { name: RETURN_RECEIPT_LABELS.navLabel }),
    ).toHaveAttribute("href", RETURN_ROUTES.receipts.list);
    expect(screen.queryByRole("link", { name: RETURN_LABELS.navLabel })).not.toBeInTheDocument();
  });

  it("mục đang mở: khớp dài nhất — RMA không sáng 'Đơn hàng', phiếu hàng hoàn không sáng 'Phiếu nhận'", () => {
    const items = NAV_GROUPS.flatMap((group) => group.items);
    expect(findActiveNavHref(RETURN_ROUTES.detail("r-1"), items)).toBe(RETURN_ROUTES.list);
    expect(findActiveNavHref(RETURN_ROUTES.receipts.detail("g-1"), items)).toBe(
      RETURN_ROUTES.receipts.list,
    );
  });
});

// WF-02 BO-3: hàng đợi duyệt thiết kế cần design-designs:APPROVE — SALES_STAFF có VIEW_PAGE nhưng BE trả 403 ở hàng đợi.
describe("Duyệt thiết kế theo design-designs:APPROVE, không theo VIEW_PAGE", () => {
  function mountRole(role: "SALES_STAFF" | "SALES_MANAGER" | "PRODUCTION_COORDINATOR") {
    vi.spyOn(api, "get").mockResolvedValue({
      data: { roles: [role], permissions: [...ROLE_PERMISSIONS[role]], dataScope: "ALL" },
    });
    mount();
  }

  it("SALES_STAFF không thấy 'Duyệt thiết kế'", async () => {
    mountRole("SALES_STAFF");
    expect(await screen.findByRole("link", { name: "Báo giá" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Duyệt thiết kế" })).not.toBeInTheDocument();
  });

  it("PRODUCTION_COORDINATOR thấy 'Duyệt thiết kế' dẫn tới vòng duyệt dự án (V20261213000200, docs 12 BR-19)", async () => {
    mountRole("PRODUCTION_COORDINATOR");
    expect(await screen.findByRole("link", { name: "Duyệt thiết kế" })).toHaveAttribute(
      "href",
      ADMIN_ROUTES.designReviewRounds.list,
    );
  });

  it("SALES_MANAGER không còn 'Duyệt thiết kế' nhưng vẫn có 'Yêu cầu báo giá thiết kế'", async () => {
    mountRole("SALES_MANAGER");
    expect(
      await screen.findByRole("link", { name: "Yêu cầu báo giá thiết kế" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Duyệt thiết kế" })).not.toBeInTheDocument();
  });

  it("chi tiết thiết kế sáng mục 'Duyệt thiết kế' và có breadcrumb qua mục đó", () => {
    const items = NAV_GROUPS.flatMap((group) => group.items);
    expect(findActiveNavHref(ADMIN_ROUTES.designs.detail("d-1"), items)).toBe(
      ADMIN_ROUTES.designReviewRounds.list,
    );
    expect(
      buildBreadcrumbItems(
        ADMIN_ROUTES.designs.detail("d-1"),
        () => true,
        () => "Ly giấy",
      ).map((item) => item.label),
    ).toEqual(["Trang quản trị", "Duyệt thiết kế", "Ly giấy"]);
  });
});

describe("L-6: 'Đơn hàng' của Sale nằm ở nhóm Bán hàng, nhóm đúng khi mở chi tiết đơn", () => {
  function GroupProbe({ pathname }: { pathname: string }) {
    const canSee = useCanSeeNavItem();
    const groups = visibleNavGroups(canSee);
    const active = findActiveNavHref(
      pathname,
      groups.flatMap((group) => group.items),
    );
    // Cùng quy tắc mở nhóm của SidebarNav: nhóm (> 1 mục) đầu tiên chứa mục đang sáng
    const open = groups.find(
      (group) => group.items.length > 1 && group.items.some((item) => item.href === active),
    );
    const ordersIn = groups
      .filter((group) => group.items.some((item) => item.href === ADMIN_ROUTES.orders.list))
      .map((group) => group.title);
    return (
      <>
        <output aria-label="open">{open?.title ?? "none"}</output>
        <output aria-label="orders-in">{ordersIn.join("|")}</output>
      </>
    );
  }

  function probe(pathname: string, permissions: readonly string[]) {
    vi.spyOn(api, "get").mockResolvedValue({
      data: { roles: [], permissions, dataScope: "ALL" },
    });
    render(
      <QueryClientProvider client={client}>
        <GroupProbe pathname={pathname} />
      </QueryClientProvider>,
    );
  }

  it("Sale (báo giá + đơn): 'Đơn hàng' chỉ ở Bán hàng; chi tiết đơn mở nhóm Bán hàng", async () => {
    probe(ADMIN_ROUTES.orders.detail("ord-1"), [
      ...ROLE_PERMISSIONS.SALES_STAFF,
      ORDER_PERMISSIONS.viewPage,
    ]);
    await waitFor(() => expect(screen.getByLabelText("orders-in")).toHaveTextContent("Bán hàng"));
    expect(screen.getByLabelText("orders-in")).not.toHaveTextContent(NAV_GROUP_LABELS.order);
    expect(screen.getByLabelText("open")).toHaveTextContent("Bán hàng");
  });

  it("Điều phối (đơn, không báo giá): 'Đơn hàng' ở nhóm Đơn hàng", async () => {
    probe(ADMIN_ROUTES.orders.detail("ord-1"), [
      ORDER_PERMISSIONS.viewPage,
      ORDER_PERMISSIONS.read,
      CREDIT_HOLD_PERMISSIONS.viewPage,
    ]);
    await waitFor(() =>
      expect(screen.getByLabelText("orders-in")).toHaveTextContent(NAV_GROUP_LABELS.order),
    );
    expect(screen.getByLabelText("orders-in")).not.toHaveTextContent("Bán hàng");
    expect(screen.getByLabelText("open")).toHaveTextContent(NAV_GROUP_LABELS.order);
  });

  it("menu và breadcrumb tiếng Việt: không còn 'Master data', 'Platform', 'Back-office'", () => {
    const titles = NAV_GROUPS.map((group) => group.title);
    expect(titles).not.toContain("Master data");
    expect(titles).not.toContain("Platform");
    expect(buildBreadcrumbItems(ADMIN_ROUTES.orders.list)[0]?.label).toBe("Trang quản trị");
  });
});
