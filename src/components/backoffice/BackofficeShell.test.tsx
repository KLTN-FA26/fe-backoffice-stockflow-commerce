import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import {
  ADMIN_ROUTES,
  GOODS_RECEIPT_PERMISSIONS,
  IDENTITY_PERMISSIONS,
  INVENTORY_ITEM_PERMISSIONS,
  INVENTORY_PERMISSIONS,
  PUTAWAY_TASK_PERMISSIONS,
  WAREHOUSE_CAPACITY_PERMISSIONS,
  WAREHOUSE_LOCATION_PERMISSIONS,
  WAREHOUSE_PERMISSIONS,
  WORKSPACE_PATHS,
} from "@/constants";
import { CREDIT_REQUEST_ROUTES } from "@/constants/credit-request";
import { INVENTORY_LABELS, INVENTORY_ROUTES } from "@/constants/inventory";

import { api } from "@/lib/api/client";
import { useAuthStore } from "@/lib/auth/auth-store";
import { useAppStore } from "@/lib/store/use-app-store";

import { ThemeProvider } from "@/components/theme-provider";

import { BackofficeShell, buildBreadcrumbItems } from "./BackofficeShell";

import type { PermissionCode } from "@/lib/auth/me-permissions";
import type { RoleName } from "@/lib/auth/roles";

const navigation = vi.hoisted(() => ({ pathname: "/admin", search: "", push: vi.fn() }));
vi.mock("next/navigation", () => ({
  usePathname: () => navigation.pathname,
  useSearchParams: () => new URLSearchParams(navigation.search),
  useRouter: () => ({ push: navigation.push, replace: vi.fn() }),
}));

const ADJUSTMENTS = "Điều chỉnh tồn";
const MOVEMENTS = "Lịch sử biến động";
const MOVES = "Di chuyển nội bộ";
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  navigation.pathname = "/admin";
  navigation.search = "";
  navigation.push.mockReset();
  useAppStore.setState({ focusMode: false, workspacePrefix: null });
});

// Danh mục kho cho panel tab "Kho" (tên kho, kiểm kho nhớ lại còn tồn tại)
const warehouse = (id: string, prefix: string, name: string) => ({
  id,
  prefix,
  name,
  address: "12 Đường Demo",
  mapUnit: "M",
  mapWidth: 60,
  mapHeight: 40,
  status: "ACTIVE",
  version: 0,
});
const WAREHOUSES = [
  warehouse("wh-hcm", "HCM", "Kho Hồ Chí Minh"),
  warehouse("wh-bd", "BD", "Kho Bình Dương"),
];

async function renderShell(
  permissions: readonly PermissionCode[],
  role: RoleName = "Warehouse Staff",
  /** Phạm vi + kho được gán ở `/me/permissions` (BE #394). Mặc định `ALL`. */
  scope: { dataScope: "ALL" | "WAREHOUSE"; warehouses?: { id: string; prefix: string }[] } = {
    dataScope: "ALL",
  },
) {
  vi.spyOn(api, "get").mockImplementation(async (url: string) => {
    if (url === "/identity/me/permissions") {
      return { data: { roles: [role], permissions: [...permissions], ...scope } };
    }
    if (url === "/warehouses") {
      const size = WAREHOUSES.length;
      return {
        data: {
          items: WAREHOUSES,
          ...{ page: 0, size, totalElements: size, totalPages: 1 },
          ...{ hasNext: false, hasPrevious: false },
        },
      };
    }
    throw new Error(`Unexpected GET ${url}`);
  });
  useAuthStore.setState({
    user: {
      userId: crypto.randomUUID(),
      fullName: "Test actor",
      email: "actor@example.test",
      roles: [role],
      username: "actor",
      status: "ACTIVE",
      lastLoginAt: null,
      mustChangePassword: false,
    },
    status: "authenticated",
    isAuthenticated: true,
    impersonatedRole: null,
  });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const ui = () => (
    <QueryClientProvider client={client}>
      <NuqsTestingAdapter>
        <ThemeProvider>
          <BackofficeShell>
            <p>content</p>
          </BackofficeShell>
        </ThemeProvider>
      </NuqsTestingAdapter>
    </QueryClientProvider>
  );
  const { rerender, unmount } = render(ui());
  await waitFor(() =>
    expect(
      client
        .getQueryCache()
        .getAll()
        .some((query) => query.state.status === "success"),
    ).toBe(true),
  );
  // Sidebar drill-down: mục kho nằm trong màn con của item cha "Tồn kho" — mở nó nếu đang ở màn gốc
  const sidebar = document.querySelector<HTMLElement>('[data-sidebar="content"]');
  const inventoryGroup = sidebar && within(sidebar).queryByRole("button", { name: /^Tồn kho/ });
  if (inventoryGroup) await userEvent.click(inventoryGroup);
  return {
    /** Another page in the same shell, as the router does it. */
    goTo: (pathname: string, search = "") => {
      navigation.pathname = pathname;
      navigation.search = search;
      rerender(ui());
    },
    unmount,
  };
}

// Sidebar only — sub-pages also show the parent menu as a breadcrumb link.
function navLink(name: string) {
  const sidebar = document.querySelector<HTMLElement>('[data-sidebar="content"]');
  if (!sidebar) throw new Error("Sidebar content not rendered");
  return within(sidebar).queryByRole("link", { name });
}

describe("Inventory sidebar entries follow backend permission codes", () => {
  it.each([
    [
      [INVENTORY_PERMISSIONS.adjustmentViewPage, INVENTORY_PERMISSIONS.movementViewPage],
      true,
      true,
    ],
    [[INVENTORY_PERMISSIONS.adjustmentViewPage], true, false],
    [[INVENTORY_PERMISSIONS.movementViewPage], false, true],
    // READ is data access for other screens; the page needs VIEW_PAGE (BE ADR-0004)
    [[INVENTORY_PERMISSIONS.adjustmentRead, INVENTORY_PERMISSIONS.movementRead], false, false],
    [[], false, false],
  ] as const)("%j → adjustments %s, movements %s", async (permissions, adjustments, movements) => {
    await renderShell(permissions);
    expect(Boolean(navLink(ADJUSTMENTS))).toBe(adjustments);
    expect(Boolean(navLink(MOVEMENTS))).toBe(movements);
  });

  it("links to the canonical Inventory routes", async () => {
    await renderShell([
      INVENTORY_PERMISSIONS.adjustmentViewPage,
      INVENTORY_PERMISSIONS.movementViewPage,
    ]);
    expect(navLink(ADJUSTMENTS)).toHaveAttribute("href", INVENTORY_ROUTES.adjustments);
    expect(navLink(MOVEMENTS)).toHaveAttribute("href", INVENTORY_ROUTES.movements);
  });

  it("stock UPDATE alone does not show the adjustment list entry", async () => {
    await renderShell([INVENTORY_PERMISSIONS.stockUpdate, INVENTORY_PERMISSIONS.adjustmentApprove]);
    expect(navLink(ADJUSTMENTS)).not.toBeInTheDocument();
  });

  it.each<RoleName>(["System Admin", "Warehouse Manager"])(
    "%s without Inventory page codes sees no Inventory entry",
    async (role) => {
      await renderShell([], role);
      expect(navLink(ADJUSTMENTS)).not.toBeInTheDocument();
      expect(navLink(MOVEMENTS)).not.toBeInTheDocument();
    },
  );

  it("a non-allowlisted role with movement VIEW_PAGE sees Movement History", async () => {
    await renderShell([INVENTORY_PERMISSIONS.movementViewPage], "Accountant");
    expect(navLink(MOVEMENTS)).toBeInTheDocument();
  });

  it.each([
    INVENTORY_ROUTES.adjustments,
    INVENTORY_ROUTES.createAdjustment,
    INVENTORY_ROUTES.adjustment("d0000001-0000-4000-8000-000000000009"),
  ])("marks only the adjustment entry active on %s", async (pathname) => {
    navigation.pathname = pathname;
    await renderShell([
      INVENTORY_PERMISSIONS.adjustmentViewPage,
      INVENTORY_PERMISSIONS.movementViewPage,
      INVENTORY_ITEM_PERMISSIONS.viewPage,
    ]);
    expect(navLink(INVENTORY_LABELS.overviewTitle)).not.toHaveAttribute("data-active", "true");
    expect(navLink(ADJUSTMENTS)).toHaveAttribute("data-active", "true");
    expect(navLink(MOVEMENTS)).not.toHaveAttribute("data-active", "true");
  });

  it("marks only Movement History active on its route", async () => {
    navigation.pathname = INVENTORY_ROUTES.movements;
    await renderShell([
      INVENTORY_PERMISSIONS.adjustmentViewPage,
      INVENTORY_PERMISSIONS.movementViewPage,
      INVENTORY_PERMISSIONS.stockUpdate,
    ]);
    expect(navLink(MOVEMENTS)).toHaveAttribute("data-active", "true");
    expect(navLink(ADJUSTMENTS)).not.toHaveAttribute("data-active", "true");
    // Di chuyển nội bộ đã vào tab theo kho (spec 2026-11-22) — không còn ở nhóm Tồn kho
    expect(navLink(MOVES)).not.toBeInTheDocument();
  });

  it("Di chuyển nội bộ (trong tab theo kho) follows the backend guard of POST /inventory/movements (stock UPDATE)", async () => {
    navigation.pathname = ADMIN_ROUTES.warehouseMap.of("HCM");
    // Danh mục kho để nhóm tab có ≥ 2 mục (mở panel) — như NV kho thật
    await renderShell([WAREHOUSE_PERMISSIONS.viewPage, INVENTORY_PERMISSIONS.movementViewPage]);
    expect(navLink(MOVES)).not.toBeInTheDocument();
    cleanup();
    await renderShell([WAREHOUSE_PERMISSIONS.viewPage, INVENTORY_PERMISSIONS.stockUpdate]);
    expect(await screen.findByRole("link", { name: MOVES })).toHaveAttribute(
      "href",
      "/admin/warehouse-map/HCM/moves",
    );
  });

  it("marks Di chuyển nội bộ active on its page in the tab", async () => {
    navigation.pathname = ADMIN_ROUTES.warehouseMap.page("HCM", WORKSPACE_PATHS.moves);
    await renderShell([WAREHOUSE_PERMISSIONS.viewPage, INVENTORY_PERMISSIONS.stockUpdate]);
    expect(await screen.findByRole("link", { name: MOVES })).toHaveAttribute("data-active", "true");
  });
});

describe("shell shows no demo data against the real backend", () => {
  it("has no mock-only entries, no warning badges and no mock warehouse switcher", async () => {
    await renderShell([]);
    for (const name of ["Hoá đơn NCC", "Đề xuất nhập hàng"]) {
      expect(navLink(name)).not.toBeInTheDocument();
    }
    expect(document.querySelector('[data-sidebar="menu-badge"]')).toBeNull();
    expect(screen.queryByRole("button", { name: "Tất cả kho" })).not.toBeInTheDocument();
  });
});

describe("sidebar drill-down kiểu Vercel", () => {
  it("bấm item cha → thay bằng item con; tên item cha ở đầu là nút quay lại danh sách item cha", async () => {
    // renderShell tự mở màn con "Tồn kho" khi đang ở màn gốc
    await renderShell([
      INVENTORY_PERMISSIONS.adjustmentViewPage,
      INVENTORY_PERMISSIONS.movementViewPage,
    ]);
    const sidebar = document.querySelector<HTMLElement>('[data-sidebar="content"]');
    if (!sidebar) throw new Error("Sidebar content not rendered");
    expect(navLink(ADJUSTMENTS)).toBeInTheDocument();
    expect(within(sidebar).queryByRole("button", { name: /^Tồn kho/ })).not.toBeInTheDocument();

    await userEvent.click(within(sidebar).getByRole("button", { name: /^Quay lại Tồn kho/ }));
    expect(navLink(ADJUSTMENTS)).not.toBeInTheDocument();
    expect(within(sidebar).getByRole("button", { name: /^Tồn kho/ })).toBeInTheDocument();
  });

  it("đang ở trang thuộc nhóm → mở sẵn màn con của nhóm đó", async () => {
    navigation.pathname = INVENTORY_ROUTES.movements;
    await renderShell([
      INVENTORY_PERMISSIONS.adjustmentViewPage,
      INVENTORY_PERMISSIONS.movementViewPage,
    ]);
    expect(navLink(MOVEMENTS)).toHaveAttribute("data-active", "true");
    expect(screen.getByRole("button", { name: /^Quay lại Tồn kho/ })).toBeInTheDocument();
  });
});

describe("Chế độ mở rộng (focusMode) và nút thu / mở sidebar", () => {
  // Tooltip (Radix popper) của nút thu / mở dùng ResizeObserver — jsdom không có
  beforeAll(() => {
    globalThis.ResizeObserver ??= class {
      observe() {}
      unobserve() {}
      disconnect() {}
    };
  });
  const toggle = (name: string) => screen.getByRole("button", { name });

  it("bật rồi tắt chế độ mở rộng → sidebar về đúng lựa chọn của người dùng", async () => {
    await renderShell([]);
    await userEvent.click(toggle("Thu gọn thanh bên"));
    act(() => useAppStore.getState().setFocusMode(true));
    expect(toggle("Mở rộng thanh bên")).toBeInTheDocument();
    act(() => useAppStore.getState().setFocusMode(false));
    expect(toggle("Mở rộng thanh bên")).toBeInTheDocument();
  });

  it("đang mở rộng mà bấm mở sidebar → thoát chế độ mở rộng và sidebar mở", async () => {
    await renderShell([]);
    act(() => useAppStore.getState().setFocusMode(true));
    await userEvent.click(toggle("Mở rộng thanh bên"));
    expect(useAppStore.getState().focusMode).toBe(false);
    expect(toggle("Thu gọn thanh bên")).toBeInTheDocument();
  });

  it("thu nhỏ sidebar → ẩn hẳn (không còn cột icon), nút trên topbar mở lại", async () => {
    await renderShell([]);
    await userEvent.click(toggle("Thu gọn thanh bên"));
    const sidebar = document.querySelector<HTMLElement>('[data-slot="sidebar"][data-state]');
    expect(sidebar).toHaveAttribute("data-state", "collapsed");
    expect(sidebar).toHaveAttribute("data-collapsible", "offcanvas");
    // Không render bản cột icon (nút kính lúp "Tìm nhanh") — nội dung giữ nguyên bản mở rộng
    expect(screen.queryByRole("button", { name: "Tìm nhanh" })).not.toBeInTheDocument();
    // Out of the window, so out of the Tab order too; the rail that opens it again stays live
    const parts = ["header", "content", "footer"].map((part) =>
      document.querySelector(`[data-sidebar="${part}"]`),
    );
    parts.forEach((part) => expect(part).toHaveAttribute("inert"));
    expect(document.querySelector('[data-sidebar="rail"]')?.closest("[inert]")).toBeNull();
    await userEvent.click(toggle("Mở rộng thanh bên"));
    expect(sidebar).toHaveAttribute("data-state", "expanded");
    parts.forEach((part) => expect(part).not.toHaveAttribute("inert"));
  });
});

describe("sidebar parent entries follow their visible items", () => {
  function sidebar() {
    const content = document.querySelector<HTMLElement>('[data-sidebar="content"]');
    if (!content) throw new Error("Sidebar content not rendered");
    return content;
  }
  const parent = (title: string) =>
    within(sidebar()).queryByRole("button", { name: new RegExp(`^${title}`) });
  // renderShell mở màn con "Tồn kho" — quay về màn gốc để thấy các item cha
  async function showRoot() {
    const back = within(sidebar()).queryByRole("button", { name: /^Quay lại/ });
    if (back) await userEvent.click(back);
  }

  it("drops a parent entry when every item in it is denied", async () => {
    await renderShell([]);
    await showRoot();
    expect(parent("Hệ thống")).not.toBeInTheDocument();
    expect(navLink("Phân quyền")).not.toBeInTheDocument();
    expect(navLink("Việc của bạn")).toBeInTheDocument();
  });

  it("a group with one allowed item shows that item as a direct link", async () => {
    await renderShell([IDENTITY_PERMISSIONS.rbacRead]);
    await showRoot();
    expect(navLink("Phân quyền")).toBeInTheDocument();
    expect(parent("Hệ thống")).not.toBeInTheDocument();
  });

  it("keeps the parent entry when several of its items are allowed", async () => {
    await renderShell([IDENTITY_PERMISSIONS.rbacRead, IDENTITY_PERMISSIONS.usersRead]);
    await showRoot();
    expect(parent("Hệ thống")).toBeInTheDocument();
  });
});

describe('tab "Kho" tách riêng', () => {
  const PERMS = [
    WAREHOUSE_PERMISSIONS.viewPage,
    WAREHOUSE_PERMISSIONS.read,
    WAREHOUSE_LOCATION_PERMISSIONS.viewPage,
    PUTAWAY_TASK_PERMISSIONS.viewPage,
  ];

  it("ở màn gốc sidebar, link tab trỏ thẳng trang đích (không qua trang gốc chuyển hướng)", async () => {
    navigation.pathname = ADMIN_ROUTES.home;
    await renderShell(PERMS);
    // Không giới hạn kho → Danh mục kho
    expect(navLink("Kho")).toHaveAttribute("href", ADMIN_ROUTES.warehouses.list);
  });

  it("đang ở trong tab Kho, quay lại màn gốc rồi bấm Kho → chỉ mở màn con, không điều hướng", async () => {
    navigation.pathname = ADMIN_ROUTES.warehouses.list;
    await renderShell(PERMS);
    const sidebarEl = document.querySelector<HTMLElement>('[data-sidebar="content"]');
    if (!sidebarEl) throw new Error("Sidebar content not rendered");
    await userEvent.click(within(sidebarEl).getByRole("button", { name: /^Quay lại Kho/ }));
    expect(navLink("Kho")).not.toBeInTheDocument();
    await userEvent.click(within(sidebarEl).getByRole("button", { name: /^Kho/ }));
    expect(within(sidebarEl).getByRole("button", { name: /^Quay lại Kho/ })).toBeInTheDocument();
  });

  it("chưa vào kho nào → panel chỉ có Danh mục kho (chọn kho ở đó), không liệt kê kho", async () => {
    navigation.pathname = ADMIN_ROUTES.warehouses.list;
    await renderShell(PERMS);
    expect(screen.getByRole("button", { name: /^Quay lại Kho/ })).toBeInTheDocument();
    expect(screen.getByText(/bấm một kho ở Danh mục kho/)).toBeInTheDocument();
    expect(navLink("Danh mục kho")).toHaveAttribute("aria-current", "page");
    expect(navLink("Bản đồ kho")).not.toBeInTheDocument();
  });

  it.each([
    ["Danh mục kho", ADMIN_ROUTES.warehouses.list],
    ["Sức chứa kho", ADMIN_ROUTES.warehouseCapacity.list],
  ])(
    "đã vào kho rồi sang %s → panel giữ kho đó, không văng về bước chọn kho",
    async (label, path) => {
      useAppStore.setState({ workspacePrefix: "BD" });
      navigation.pathname = path;
      await renderShell([...PERMS, WAREHOUSE_CAPACITY_PERMISSIONS.viewPage]);
      // Link của kho vẫn trỏ về BD, nhưng không dòng nào của kho sáng — trang đang mở là trang xem mọi kho
      const map = await screen.findByRole("link", { name: "Bản đồ kho" });
      expect(map).toHaveAttribute("href", ADMIN_ROUTES.warehouseMap.of("BD"));
      expect(map).not.toHaveAttribute("aria-current");
      // Đầu panel là dòng đổi kho: tên + prefix kho đang làm việc
      const switcher = await screen.findByRole("button", { name: "Đổi kho: BD" });
      await waitFor(() => expect(switcher.parentElement).toHaveTextContent("Kho Bình Dương"));
      expect(navLink(label)).toHaveAttribute("aria-current", "page");
      expect(screen.queryByText(/bấm một kho ở Danh mục kho/)).not.toBeInTheDocument();
    },
  );

  it("kho nhớ lại không còn trong danh mục → về gợi ý chọn kho", async () => {
    useAppStore.setState({ workspacePrefix: "XX" });
    navigation.pathname = ADMIN_ROUTES.warehouses.list;
    await renderShell(PERMS);
    await waitFor(() => expect(screen.getByText(/bấm một kho ở Danh mục kho/)).toBeVisible());
    const back = screen.getByRole("button", { name: /^Quay lại Kho/ });
    expect(back.parentElement).toHaveTextContent(/^Kho$/);
    expect(screen.queryByRole("button", { name: /Đổi kho/ })).toBeNull();
    expect(navLink("Bản đồ kho")).not.toBeInTheDocument();
  });

  it("URL trong kho thắng kho nhớ lại — panel theo prefix trên URL", async () => {
    useAppStore.setState({ workspacePrefix: "BD" });
    navigation.pathname = ADMIN_ROUTES.warehouseMap.of("HCM");
    await renderShell(PERMS);
    expect(navLink("Bản đồ kho")).toHaveAttribute("href", ADMIN_ROUTES.warehouseMap.of("HCM"));
    expect(navLink("Bản đồ kho")).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("button", { name: "Đổi kho: HCM" })).toBeInTheDocument();
  });

  it("trong một kho → panel là các trang của kho đó; breadcrumb có kho nhưng không có nút đổi kho", async () => {
    navigation.pathname = ADMIN_ROUTES.warehouseMap.of("HCM");
    await renderShell(PERMS);
    expect(navLink("Bản đồ kho")).toHaveAttribute("aria-current", "page");
    expect(navLink("Gợi ý vị trí")).toHaveAttribute(
      "href",
      ADMIN_ROUTES.warehouseMap.slotting("HCM"),
    );
    const crumbs = screen.getByRole("navigation", { name: "Breadcrumb" });
    expect(within(crumbs).getByRole("link", { name: "Kho" })).toBeInTheDocument();
    expect(crumbs).toHaveTextContent("HCM");
    expect(within(crumbs).queryByRole("button", { name: /Đổi kho/ })).toBeNull();
    expect(crumbs).toHaveTextContent("Bản đồ kho");
  });

  it("trong một kho, không có quyền cất hàng → không có link Gợi ý vị trí", async () => {
    navigation.pathname = ADMIN_ROUTES.warehouseMap.of("HCM");
    await renderShell(PERMS.filter((code) => code !== PUTAWAY_TASK_PERMISSIONS.viewPage));
    expect(navLink("Bản đồ kho")).toBeInTheDocument();
    expect(navLink("Gợi ý vị trí")).not.toBeInTheDocument();
  });

  it('trong một kho → panel có tiêu đề nhóm "Bản đồ"; nhóm "Vận hành" rỗng thì không hiện', async () => {
    navigation.pathname = ADMIN_ROUTES.warehouseMap.of("HCM");
    // Không có quyền màn vận hành nào → nhóm "Vận hành" rỗng
    await renderShell(PERMS.filter((code) => code !== PUTAWAY_TASK_PERMISSIONS.viewPage));
    const panel = document.querySelector<HTMLElement>('[data-sidebar="content"]');
    if (!panel) throw new Error("Sidebar not rendered");
    expect(within(panel).getByText("Bản đồ")).toBeInTheDocument();
    expect(within(panel).queryByText("Vận hành")).not.toBeInTheDocument();
  });

  it('trong một kho, có quyền cất hàng → nhóm "Vận hành" có Cất hàng của kho đó', async () => {
    navigation.pathname = ADMIN_ROUTES.warehouseMap.of("HCM");
    await renderShell(PERMS);
    const panel = document.querySelector<HTMLElement>('[data-sidebar="content"]');
    if (!panel) throw new Error("Sidebar not rendered");
    expect(within(panel).getByText("Vận hành")).toBeInTheDocument();
    expect(navLink("Cất hàng")).toHaveAttribute("href", "/admin/warehouse-map/HCM/putaway");
  });

  it('trong một kho, có quyền phiếu nhận → "Nhận hàng" đứng đầu nhóm Vận hành, trước Cất hàng', async () => {
    navigation.pathname = ADMIN_ROUTES.warehouseMap.of("HCM");
    // Nhận hàng tại kho là kiểm đếm / xác nhận phiếu → gate UPDATE (HOP-DONG-API-1 §E1)
    await renderShell([
      ...PERMS,
      GOODS_RECEIPT_PERMISSIONS.viewPage,
      GOODS_RECEIPT_PERMISSIONS.update,
    ]);
    const receiving = navLink("Nhận hàng");
    const putaway = navLink("Cất hàng");
    expect(receiving).toHaveAttribute(
      "href",
      ADMIN_ROUTES.warehouseMap.page("HCM", WORKSPACE_PATHS.receiving),
    );
    if (!receiving || !putaway) throw new Error("Thiếu link Nhận hàng / Cất hàng");
    // Thứ tự theo luồng kho (docs 03 → 05): nhận trước, cất sau
    expect(
      receiving.compareDocumentPosition(putaway) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it('chỉ xem phiếu nhận (VIEW_PAGE, không UPDATE — Kế toán) → không có "Nhận hàng" trong kho', async () => {
    navigation.pathname = ADMIN_ROUTES.warehouseMap.of("HCM");
    await renderShell([...PERMS, GOODS_RECEIPT_PERMISSIONS.viewPage]);
    expect(navLink("Nhận hàng")).not.toBeInTheDocument();
  });

  it('không có quyền phiếu nhận → panel trong kho không có "Nhận hàng"', async () => {
    navigation.pathname = ADMIN_ROUTES.warehouseMap.of("HCM");
    await renderShell(PERMS);
    expect(navLink("Nhận hàng")).not.toBeInTheDocument();
  });

  it("breadcrumb phiếu trong Nhận hàng: Kho / kho / Nhận hàng (link) / id", () => {
    const items = buildBreadcrumbItems(
      ADMIN_ROUTES.warehouseMap.page("HCM", WORKSPACE_PATHS.receivingReturn("gr-9")),
    );
    expect(items.map((item) => item.label)).toEqual([
      "Trang quản trị",
      "Kho",
      "HCM",
      "Nhận hàng",
      "gr-9",
    ]);
    expect(items.at(-2)?.href).toBe(
      ADMIN_ROUTES.warehouseMap.page("HCM", WORKSPACE_PATHS.receiving),
    );
  });

  it("chỉ có quyền một trang trong kho (không có quyền bản đồ) → tab vẫn hiện", async () => {
    navigation.pathname = ADMIN_ROUTES.home;
    await renderShell([PUTAWAY_TASK_PERMISSIONS.viewPage]);
    expect(navLink("Kho")).toBeInTheDocument();
  });

  it("không có quyền bản đồ → panel trong kho không có dòng Bản đồ, vẫn có trang được phép", async () => {
    navigation.pathname = ADMIN_ROUTES.warehouseMap.slotting("HCM");
    // Danh mục kho để nhóm có ≥ 2 mục (nhóm một mục thì sidebar link thẳng, không mở panel) — như NV kho thật
    await renderShell([WAREHOUSE_PERMISSIONS.viewPage, PUTAWAY_TASK_PERMISSIONS.viewPage]);
    expect(await screen.findByRole("link", { name: "Gợi ý vị trí" })).toBeInTheDocument();
    expect(navLink("Bản đồ kho")).not.toBeInTheDocument();
  });

  it("kho không được gán → panel chỉ còn Bản đồ (bản đồ không giới hạn theo kho được gán — 06)", async () => {
    navigation.pathname = ADMIN_ROUTES.warehouseMap.of("HCM");
    await renderShell(PERMS, "Warehouse Staff", {
      dataScope: "WAREHOUSE",
      warehouses: [{ id: "wh-bd", prefix: "BD" }],
    });
    expect(await screen.findByRole("link", { name: "Bản đồ kho" })).toBeInTheDocument();
    expect(navLink("Gợi ý vị trí")).not.toBeInTheDocument();
  });

  it("breadcrumb trang Gợi ý vị trí: nhãn cuối là tên trang", () => {
    expect(buildBreadcrumbItems(ADMIN_ROUTES.warehouseMap.slotting("BD")).at(-1)?.label).toBe(
      "Gợi ý vị trí",
    );
  });

  it('nhóm "Tồn kho" không còn chứa trang của module bản đồ', async () => {
    navigation.pathname = INVENTORY_ROUTES.movements;
    await renderShell([
      INVENTORY_PERMISSIONS.movementViewPage,
      INVENTORY_PERMISSIONS.adjustmentViewPage,
      WAREHOUSE_PERMISSIONS.viewPage,
    ]);
    expect(navLink(MOVEMENTS)).toBeInTheDocument();
    expect(navLink("Danh mục kho")).not.toBeInTheDocument();
  });
});

describe("Breadcrumb về đúng danh sách vừa rời đi", () => {
  const PERMS: readonly PermissionCode[] = [
    "sales-orders:VIEW_PAGE",
    "customer-customers:VIEW_PAGE",
  ];
  const back = (name: string) =>
    within(screen.getByRole("navigation", { name: "Breadcrumb" })).getByRole("link", { name });

  it("đơn mở từ danh sách đang lọc: link giữ bộ lọc và trang; menu vẫn mở danh sách trơn", async () => {
    navigation.pathname = ADMIN_ROUTES.orders.list;
    navigation.search = "status=Draft&page=2&create=true";
    const shell = await renderShell(PERMS);
    shell.goTo(ADMIN_ROUTES.orders.detail("so-1"));
    expect(back("Đơn hàng")).toHaveAttribute("href", "/admin/orders?status=Draft&page=2");
    // Another record of the same list, then another list in between: the plain list again
    shell.goTo(ADMIN_ROUTES.orders.detail("so-2"));
    expect(back("Đơn hàng")).toHaveAttribute("href", "/admin/orders?status=Draft&page=2");
    shell.goTo(ADMIN_ROUTES.customers.list);
    shell.goTo(ADMIN_ROUTES.orders.detail("so-2"));
    expect(back("Đơn hàng")).toHaveAttribute("href", "/admin/orders");
  });

  it("đăng xuất: người sau không mang bộ lọc của người trước", async () => {
    navigation.pathname = ADMIN_ROUTES.orders.list;
    navigation.search = "status=Draft";
    const shell = await renderShell(PERMS);
    shell.unmount();
    navigation.pathname = ADMIN_ROUTES.orders.detail("so-1");
    navigation.search = "";
    await renderShell(PERMS);
    expect(back("Đơn hàng")).toHaveAttribute("href", "/admin/orders");
  });
});

describe("Tìm nhanh trang (sidebar)", () => {
  const openSearch = async () => {
    await userEvent.click(screen.getByRole("button", { name: "Tìm toàn cục" }));
    return screen.findByRole("dialog");
  };

  it("gõ tên trang không dấu → hiện trang, chọn thì điều hướng tới trang đó", async () => {
    await renderShell([INVENTORY_PERMISSIONS.adjustmentViewPage]);
    const dialog = await openSearch();
    await userEvent.type(within(dialog).getByPlaceholderText("Tìm trang…"), "dieu chinh ton");
    await userEvent.click(within(dialog).getByRole("option", { name: new RegExp(ADJUSTMENTS) }));
    expect(navigation.push).toHaveBeenCalledWith(INVENTORY_ROUTES.adjustments);
  });

  it("chỉ tìm thấy trang người dùng có quyền xem", async () => {
    await renderShell([INVENTORY_PERMISSIONS.adjustmentViewPage]);
    const dialog = await openSearch();
    await userEvent.type(within(dialog).getByPlaceholderText("Tìm trang…"), MOVEMENTS);
    expect(within(dialog).queryByRole("option")).not.toBeInTheDocument();
    expect(within(dialog).getByText("Không có trang phù hợp")).toBeInTheDocument();
  });

  it("Ctrl+K mở hộp tìm", async () => {
    await renderShell([]);
    await userEvent.keyboard("{Control>}k{/Control}");
    expect(await screen.findByRole("dialog")).toBeInTheDocument();
  });

  it("phím F mở hộp tìm, nhưng gõ F trong ô nhập thì không", async () => {
    await renderShell([]);
    await userEvent.keyboard("f");
    const dialog = await screen.findByRole("dialog");
    const input = within(dialog).getByPlaceholderText("Tìm trang…");
    await userEvent.type(input, "f");
    expect(input).toHaveValue("f");
    await userEvent.click(within(dialog).getByRole("button", { name: "Esc" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });
});

describe("menu theo hồ sơ công việc (HOP-DONG-API-1 §E1)", () => {
  const SALE: readonly PermissionCode[] = [
    "sales-quotes:CREATE",
    "sales-quotes:VIEW_PAGE",
    "sales-orders:VIEW_PAGE",
    "sales-order-credit-holds:VIEW_PAGE",
    "payment-installments:VIEW_PAGE",
    "production-schedule:VIEW_PAGE",
    "production-orders:VIEW_PAGE",
  ];
  const FINANCE: readonly PermissionCode[] = [
    "payment-receipts:CREATE",
    "payment-receipts:VIEW_PAGE",
    "payment-bank-transactions:VIEW_PAGE",
  ];
  const sidebar = () => {
    const content = document.querySelector<HTMLElement>('[data-sidebar="content"]');
    if (!content) throw new Error("Sidebar content not rendered");
    return content;
  };
  const parent = (title: string) =>
    within(sidebar()).queryByRole("button", { name: new RegExp(`^${title}`) });
  const breadcrumb = () => screen.getByRole("navigation", { name: "Breadcrumb" });
  afterEach(() => window.localStorage.clear());

  it("Kinh doanh: mọi dòng hiện sẵn dưới tiêu đề nhóm; lịch và đơn sản xuất không lên menu", async () => {
    await renderShell(SALE, "Sales Staff");
    // Nothing to open first: the rows stand under their heading, no parent entry
    const money = await within(sidebar()).findByRole("list", { name: "Tiền của khách" });
    expect(parent("Tiền của khách")).not.toBeInTheDocument();
    // A section with one page the user may open goes by the name of that page
    expect(within(money).getByRole("link", { name: "Đợt thanh toán" })).toHaveAttribute(
      "href",
      "/admin/payment/installments",
    );
    expect(
      within(money).getByRole("link", { name: "Đơn & hợp đồng chờ duyệt công nợ" }),
    ).toHaveAttribute("href", "/admin/orders/credit-holds");
    expect(parent("Sản xuất")).not.toBeInTheDocument();
    expect(navLink("Đơn sản xuất")).not.toBeInTheDocument();
    // Một hồ sơ khớp → bố cục cố định, không có ô chọn bố cục
    expect(screen.queryByRole("combobox", { name: "Bố cục menu" })).not.toBeInTheDocument();
  });

  const CREDIT: readonly PermissionCode[] = [
    ...FINANCE,
    "sales-order-credit-holds:VIEW_PAGE",
    "customer-credit-requests:VIEW_PAGE",
    "customer-credit-requests:READ",
  ];
  const strip = (name: string) => screen.queryByRole("navigation", { name });

  it("các màn cùng một việc: một dòng trên menu, thành hàng tab ở đầu mỗi màn", async () => {
    navigation.pathname = CREDIT_REQUEST_ROUTES.list;
    await renderShell(CREDIT, "Accountant");
    await waitFor(() => expect(strip("Duyệt công nợ")).toBeInTheDocument());
    const row = navLink("Duyệt công nợ");
    expect(row).toHaveAttribute("href", "/admin/orders/credit-holds");
    expect(row).toHaveAttribute("data-active", "true");
    const tabs = within(strip("Duyệt công nợ") as HTMLElement).getAllByRole("link");
    expect(tabs.map((tab) => [tab.textContent, tab.getAttribute("aria-current")])).toEqual([
      ["Đơn & hợp đồng chờ duyệt công nợ", null],
      ["Đề nghị cấp hạn mức", "page"],
    ]);
  });

  it("mở một chứng từ của việc đó: hàng tab nhường chỗ cho đầu trang của chứng từ, dòng menu vẫn sáng", async () => {
    navigation.pathname = CREDIT_REQUEST_ROUTES.detail("4f0c");
    await renderShell(CREDIT, "Accountant");
    await waitFor(() => expect(navLink("Duyệt công nợ")).toHaveAttribute("data-active", "true"));
    expect(strip("Duyệt công nợ")).not.toBeInTheDocument();
  });

  it("trang chủ mang một tên ở menu và breadcrumb", async () => {
    navigation.pathname = ADMIN_ROUTES.orders.creditHolds;
    await renderShell(SALE, "Sales Staff");
    const root = await within(breadcrumb()).findByRole("link", { name: "Việc của bạn" });
    expect(root).toHaveAttribute("href", "/admin");
    expect(within(breadcrumb()).queryByText("Trang quản trị")).not.toBeInTheDocument();
  });

  it("breadcrumb mang tên của trang; trang hồ sơ ẩn vẫn tìm qua danh mục", async () => {
    navigation.pathname = ADMIN_ROUTES.orders.creditHolds;
    await renderShell(SALE, "Sales Staff");
    await waitFor(() =>
      expect(
        within(breadcrumb()).getByText("Đơn & hợp đồng chờ duyệt công nợ"),
      ).toBeInTheDocument(),
    );
    cleanup();
    navigation.pathname = ADMIN_ROUTES.productionOrders.list;
    await renderShell(SALE, "Sales Staff");
    await waitFor(() => expect(within(breadcrumb()).getByText("Đơn sản xuất")).toBeInTheDocument());
    expect(navLink("Đơn sản xuất")).not.toBeInTheDocument();
  });

  it("tìm nhanh trang: đúng tên và nhóm trên menu, tên cũ vẫn ra trang", async () => {
    await renderShell(SALE, "Sales Staff");
    await userEvent.click(screen.getByRole("button", { name: "Tìm toàn cục" }));
    const dialog = await screen.findByRole("dialog");
    const page = () =>
      within(dialog).getByRole("option", { name: /Đợt thanh toán.*Tiền của khách/ });
    const input = within(dialog).getByPlaceholderText("Tìm trang…");
    await userEvent.type(input, "dot thanh");
    expect(page()).toBeInTheDocument();
    // What Sales called it before every page got one name
    await userEvent.clear(input);
    await userEvent.type(input, "lich thu");
    expect(page()).toBeInTheDocument();
  });

  it("khớp nhiều hồ sơ (vd quản trị) → menu đầy đủ, không có ô chọn bố cục ở đáy sidebar", async () => {
    await renderShell([...SALE, ...FINANCE], "Sales Staff");
    await waitFor(() => expect(parent("Thanh toán & hoá đơn")).toBeInTheDocument());
    expect(parent("Thu tiền & công nợ")).not.toBeInTheDocument();
    expect(screen.queryByRole("combobox", { name: "Bố cục menu" })).not.toBeInTheDocument();
    expect(screen.queryByText("Tất cả chức năng")).not.toBeInTheDocument();
  });
});
