import { Suspense } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";
import { afterEach, describe, expect, it, vi } from "vitest";

import { STORAGE_KEYS, WAREHOUSE_LOCATION_LABELS as L, WAREHOUSE_MAP_LIMITS } from "@/constants";
import { api } from "@/lib/api/client";
import { useAuthStore } from "@/lib/auth/auth-store";
import { WorkspaceWarehouseProvider } from "@/lib/workspace";

import { BIN_PACKING_FIXTURE } from "@/test/bin-packing";

import { LAYOUT } from "@/features/warehouse-map/__fixtures__/layout";

import { LocationDetail } from "./detail/LocationDetail";
import { LocationList } from "./LocationList";

import type { ReactNode } from "react";
import type { AssignedWarehouse, PermissionCode } from "@/lib/auth";

// Khung 3D (three) không dựng được trong jsdom — thay bằng chỗ giữ có mã ô.
vi.mock("@/components/backoffice/bin-viewer/BinViewer", () => ({
  BinViewer: ({ code }: { code: string }) => <div data-testid="bin-viewer">{code}</div>,
}));

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
Element.prototype.scrollIntoView ??= () => {};

const HCM = { id: "wh-hcm", prefix: "HCM", name: "Kho Hồ Chí Minh" };
const LAYOUT_URL = "/warehouses/wh-hcm/layout";
const STOCK_URL = "/inventory/warehouses/wh-hcm/stock-items";
const CARTONS_URL = "/inventory/stock-packages";
const SUMMARY_URL = "/inventory/stock-packages/location-summary";
const PACKING_URL = "/inventory/stock-packages/bin-packing";

const page = <T,>(items: T[]) => ({
  items,
  page: 0,
  size: 200,
  totalElements: items.length,
  totalPages: 1,
  hasNext: false,
  hasPrevious: false,
});

const STOCK = [
  { locationCode: "HCM-A01-1-A", sku: "SOFA-01", lotNumber: "L1", onHand: 10, reserved: 4 },
  { locationCode: "HCM-A01-1-A", sku: "SOFA-02", lotNumber: "L2", onHand: 5, reserved: 0 },
  { locationCode: "HCM-RCV01", sku: "CHAIR-9", onHand: 12, reserved: 0 },
];

const locationOf = (params: unknown) =>
  typeof params === "object" && params !== null && "location" in params ? params.location : null;

/** Quản lý kho: bản đồ + tồn + thùng + lịch sử di chuyển. */
const MANAGER: PermissionCode[] = [
  "warehouse-locations:VIEW_PAGE",
  "warehouse-locations:READ",
  "inventory-stock-items:READ",
  "inventory-stock-packages:READ",
  "inventory-stock-movements:VIEW_PAGE",
];
/** Xem được bản đồ nhưng không có quyền tồn. */
const MAP_ONLY: PermissionCode[] = ["warehouse-locations:VIEW_PAGE", "warehouse-locations:READ"];

function setup(
  permissions: readonly PermissionCode[],
  opts: {
    warehouses?: AssignedWarehouse[];
    search?: string;
    ui?: ReactNode;
    cartons?: number;
  } = {},
) {
  const get = vi
    .spyOn(api, "get")
    .mockImplementation(async (url: string, config?: { params?: unknown }) => {
      if (url === "/identity/me/permissions")
        return {
          data: {
            roles: ["TEST"],
            permissions,
            dataScope: opts.warehouses ? "WAREHOUSE" : "ALL",
            ...(opts.warehouses ? { warehouses: opts.warehouses } : {}),
          },
        };
      if (url === LAYOUT_URL) return { data: LAYOUT };
      if (url === PACKING_URL)
        return {
          data: {
            ...BIN_PACKING_FIXTURE,
            locationCode: (config?.params as { locationCode?: string } | undefined)?.locationCode,
          },
        };
      if (url === STOCK_URL) return { data: page(STOCK) };
      if (url === SUMMARY_URL)
        return {
          data: [
            {
              sku: "SOFA-01",
              lotNumber: "L1",
              status: "AVAILABLE",
              wholeCartons: 2,
              wholeCartonUnits: 10,
              looseUnits: 0,
              totalUnits: 10,
            },
          ],
        };
      if (url === CARTONS_URL && locationOf(config?.params) === "HCM-A01-1-A" && opts.cartons)
        return {
          data: page(
            Array.from({ length: opts.cartons }, (_, i) => ({
              lpn: `LPN-20261111-${String(i + 1).padStart(6, "0")}`,
              sku: "SOFA-01",
              lotNumber: "L1",
              nominalQty: 5,
              onHand: 5,
              reserved: 0,
              status: "IN_STOCK",
            })),
          ),
        };
      if (url === CARTONS_URL && locationOf(config?.params) === "HCM-A01-1-A")
        return {
          data: page([
            {
              lpn: "LPN-20261111-000001",
              sku: "SOFA-01",
              lotNumber: "L1",
              nominalQty: 5,
              onHand: 5,
              reserved: 0,
              status: "IN_STOCK",
            },
          ]),
        };
      throw new Error(`Không có mock cho GET ${url}`);
    });
  useAuthStore.setState({
    user: {
      userId: "u-test",
      fullName: "Test",
      email: "t@example.com",
      roles: ["TEST"],
      username: "test",
      status: "ACTIVE",
      lastLoginAt: null,
      mustChangePassword: false,
    },
    isAuthenticated: true,
    status: "authenticated",
    impersonatedRole: null,
  });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <NuqsTestingAdapter searchParams={opts.search ?? ""} hasMemory>
        <WorkspaceWarehouseProvider value={HCM}>
          <Suspense fallback={<div>loading</div>}>{opts.ui ?? <LocationList />}</Suspense>
        </WorkspaceWarehouseProvider>
      </NuqsTestingAdapter>
    </QueryClientProvider>,
  );
  const calls = (url: string) => get.mock.calls.filter(([called]) => called === url).length;
  return { user: userEvent.setup(), calls, get };
}

const rowCodes = () =>
  screen
    .getAllByRole("row")
    .slice(1)
    .map((row) => within(row).queryByRole("button", { name: /^HCM-/ })?.textContent)
    .filter(Boolean);
const header = (name: string) => screen.queryByRole("columnheader", { name: new RegExp(name) });

afterEach(() => {
  vi.restoreAllMocks();
  push.mockReset();
  window.localStorage.clear();
});

describe("Danh sách vị trí — quản lý kho ở kho được gán", () => {
  it("liệt kê mọi bin và khu vực có mã, kèm hàng trong vị trí", async () => {
    setup(MANAGER, { warehouses: [{ id: "wh-hcm", prefix: "HCM" }] });
    expect(await screen.findByRole("button", { name: "HCM-A01-1-A" })).toBeInTheDocument();
    expect(rowCodes()).toEqual(["HCM-A01-1-A", "HCM-A01-1-B", "HCM-A01-2-A", "HCM-RCV01"]);
    const first = screen.getAllByRole("row")[1];
    expect(await within(first!).findByText("SOFA-01")).toBeInTheDocument();
    expect(within(first!).getByText("15")).toBeInTheDocument();
  });

  it("search chính lọc theo mã hoặc SKU phía FE — không gọi lại API", async () => {
    const { user, calls } = setup(MANAGER);
    await screen.findByRole("button", { name: "HCM-A01-1-A" });
    await waitFor(() => expect(calls(STOCK_URL)).toBe(1));
    await user.type(screen.getByPlaceholderText(L.searchPlaceholder), "chair");
    await waitFor(() => expect(rowCodes()).toEqual(["HCM-RCV01"]));
    expect(calls(LAYOUT_URL)).toBe(1);
    expect(calls(STOCK_URL)).toBe(1);
  });

  it("lọc từ link (?status=BLOCKED) → chỉ bin bị khoá, có chip; X trả lại dòng", async () => {
    const { user } = setup(MANAGER, { search: "?status=BLOCKED" });
    await waitFor(() => expect(rowCodes()).toEqual(["HCM-A01-1-B"]));
    await user.click(screen.getByRole("button", { name: `Xoá ${L.column.status}` }));
    await waitFor(() => expect(rowCodes()).toHaveLength(4));
  });

  it("lọc không ra → empty 'Không tìm thấy' giữ header, Bỏ bộ lọc trả lại dòng", async () => {
    const { user } = setup(MANAGER, { search: "?code=khong-co" });
    expect(await screen.findByText(L.filteredTitle)).toBeInTheDocument();
    expect(header(L.column.code)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: L.clearFilters }));
    await waitFor(() => expect(rowCodes()).toHaveLength(4));
  });

  it("tắt một cột → header biến mất, chip x/y; X đưa cột về", async () => {
    const { user } = setup(MANAGER);
    await screen.findByRole("button", { name: "HCM-A01-1-A" });
    // Kệ, tầng (đã có trong mã vị trí), công dụng và tải trọng ẩn sẵn cho bảng vừa màn 1440
    expect(header(L.column.shelf)).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Chọn cột hiển thị" }));
    await user.click(screen.getByRole("option", { name: L.column.zone }));
    expect(header(L.column.zone)).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: `Xoá ${L.summaryColumns}` }).parentElement,
    ).toHaveTextContent("7/12");
    await user.keyboard("{Escape}");
    await user.click(screen.getByRole("button", { name: `Xoá ${L.summaryColumns}` }));
    expect(header(L.column.zone)).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: `Xoá ${L.summaryColumns}` }),
    ).not.toBeInTheDocument();
  });

  it("cột đã lưu có key lạ → bỏ, vẫn giữ cột mã vị trí", async () => {
    window.localStorage.setItem(
      STORAGE_KEYS.adminWarehouseLocationsConfig,
      JSON.stringify({ visibleColumns: ["status", "bogus"], pageSize: 7 }),
    );
    setup(MANAGER);
    await screen.findByRole("button", { name: "HCM-A01-1-A" });
    expect(header(L.column.code)).toBeInTheDocument();
    expect(header(L.column.status)).toBeInTheDocument();
    expect(header(L.column.zone)).not.toBeInTheDocument();
  });

  it("bấm mã vị trí → sang trang chi tiết riêng của vị trí đó", async () => {
    const { user } = setup(MANAGER);
    await user.click(await screen.findByRole("button", { name: "HCM-A01-1-A" }));
    expect(push).toHaveBeenCalledWith("/admin/warehouse-map/HCM/locations/HCM-A01-1-A");
  });
});

describe("Trang chi tiết vị trí", () => {
  it("mã + trạng thái, thông số, tem QR + Code 128, hàng theo SKU / lô và thùng LPN", async () => {
    const { user } = setup(MANAGER, { ui: <LocationDetail code="HCM-A01-1-A" /> });
    expect(
      await screen.findByRole("heading", { level: 1, name: "HCM-A01-1-A" }),
    ).toBeInTheDocument();
    // Khoang hàng: thùng đang nằm trong vị trí vẽ thành kiện + tem QR / Code 128 trên dầm
    const bay = screen.getByRole("region", { name: L.detail.bay("HCM-A01-1-A") });
    expect(within(bay).getByRole("img", { name: "QR HCM-A01-1-A" })).toBeInTheDocument();
    expect(within(bay).getByRole("img", { name: "Mã vạch HCM-A01-1-A" })).toBeInTheDocument();
    expect(await within(bay).findByTitle("LPN-20261111-000001 — SOFA-01")).toBeInTheDocument();
    // Một câu đang chứa từ dữ liệu bảng hàng: 1 SKU, 2 thùng, 10 cái
    expect(await screen.findByText(L.detail.contains)).toBeInTheDocument();
    expect(screen.getByText(L.detail.contains).parentElement).toHaveTextContent(
      /1\s*SKU,\s*2\s*thùng,\s*10\s*cái/,
    );
    // LPN đầy đủ: trên kiện trong khoang + dòng của bảng thùng
    expect(await screen.findAllByText("LPN-20261111-000001")).toHaveLength(2);
    // Vị trí trong kệ: bin khác là link sang trang của nó
    const locator = screen.getByRole("navigation", { name: L.detail.locator });
    expect(
      within(locator).getByRole("link", { name: L.detail.locatorBin("HCM-A01-1-B") }),
    ).toHaveAttribute("href", "/admin/warehouse-map/HCM/locations/HCM-A01-1-B");
    expect(screen.getByRole("link", { name: L.detail.movements })).toHaveAttribute(
      "href",
      "/admin/movements?location=HCM-A01-1-A",
    );
    await user.click(screen.getByRole("button", { name: "Sao chép LPN-20261111-000001" }));
    expect(await navigator.clipboard.readText()).toBe("LPN-20261111-000001");
  });

  it('nhiều thùng hơn sức vẽ của khoang → vẽ tối đa rồi gom "+N thùng", bảng bên dưới vẫn đủ', async () => {
    setup(MANAGER, { ui: <LocationDetail code="HCM-A01-1-A" />, cartons: 15 });
    const bay = await screen.findByRole("region", { name: L.detail.bay("HCM-A01-1-A") });
    expect(
      await within(bay).findByText(L.detail.bayMore(15 - WAREHOUSE_MAP_LIMITS.bayCartonsShown)),
    ).toBeInTheDocument();
    expect(within(bay).getAllByTitle(/^LPN-20261111-/)).toHaveLength(
      WAREHOUSE_MAP_LIMITS.bayCartonsShown,
    );
  });

  it("ô kệ (BIN) có nút Xem 3D: mở hộp thoại xếp thử của chính ô đó", async () => {
    const { user, get } = setup(MANAGER, { ui: <LocationDetail code="HCM-A01-1-A" /> });
    await user.click(await screen.findByRole("button", { name: "Xem 3D" }));
    const dialog = await screen.findByRole("dialog", { name: "Xếp thử ô kệ HCM-A01-1-A" });
    expect(await within(dialog).findByText("Không lọt")).toBeInTheDocument();
    expect(within(dialog).getByTestId("bin-viewer")).toHaveTextContent("HCM-A01-1-A");
    expect(get).toHaveBeenCalledWith(
      PACKING_URL,
      expect.objectContaining({ params: { locationCode: "HCM-A01-1-A" } }),
    );
  });

  it("khu vực (không phải BIN) và người không đọc được thùng → không có nút Xem 3D", async () => {
    setup(MANAGER, { ui: <LocationDetail code="HCM-RCV01" /> });
    expect(await screen.findByRole("heading", { level: 1, name: "HCM-RCV01" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Xem 3D" })).not.toBeInTheDocument();
  });

  it("chỉ xem bản đồ (không quyền thùng) → ô kệ cũng không có nút Xem 3D", async () => {
    setup(MAP_ONLY, { ui: <LocationDetail code="HCM-A01-1-A" /> });
    expect(
      await screen.findByRole("heading", { level: 1, name: "HCM-A01-1-A" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Xem 3D" })).not.toBeInTheDocument();
  });

  it("mã không có trong kho → báo không tìm thấy + đường về danh sách", async () => {
    setup(MANAGER, { ui: <LocationDetail code="HCM-KHONG-CO" /> });
    expect(await screen.findByText(L.detail.notFoundTitle)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: L.detail.backToList })).toHaveAttribute(
      "href",
      "/admin/warehouse-map/HCM/locations",
    );
  });
});

describe("Danh sách vị trí — phân quyền (UI-only, BE re-check)", () => {
  it("không có quyền tồn → báo, bỏ cột hàng, không gọi API tồn", async () => {
    const { calls } = setup(MAP_ONLY);
    expect(await screen.findByText(L.stockNoPermission)).toBeInTheDocument();
    expect(rowCodes()).toHaveLength(4);
    expect(header(L.column.onHand)).not.toBeInTheDocument();
    expect(calls(STOCK_URL)).toBe(0);
  });

  it("không được gán kho này → vẫn xem mã vị trí, không gọi API tồn (tránh 403)", async () => {
    const { calls } = setup(MANAGER, { warehouses: [{ id: "wh-bd", prefix: "BD" }] });
    expect(await screen.findByText(L.stockNotAssigned)).toBeInTheDocument();
    expect(calls(STOCK_URL)).toBe(0);
  });

  it("trang chi tiết ở kho không được gán → vẫn có mã, tem; hàng / thùng báo không có quyền, không gọi API", async () => {
    const { calls } = setup(MANAGER, {
      warehouses: [{ id: "wh-bd", prefix: "BD" }],
      ui: <LocationDetail code="HCM-A01-1-A" />,
    });
    expect(await screen.findByRole("img", { name: "QR HCM-A01-1-A" })).toBeInTheDocument();
    expect(await screen.findByText(L.detail.contentsNoPermission)).toBeInTheDocument();
    expect(calls(SUMMARY_URL)).toBe(0);
    expect(calls(CARTONS_URL)).toBe(0);
  });

  it("không có quyền xem bản đồ → chặn cả trang, không gọi layout", async () => {
    const { calls } = setup(["inventory-stock-items:READ"]);
    await waitFor(() => expect(calls("/identity/me/permissions")).toBeGreaterThan(0));
    expect(screen.queryByRole("button", { name: "HCM-A01-1-A" })).not.toBeInTheDocument();
    expect(calls(LAYOUT_URL)).toBe(0);
  });
});
