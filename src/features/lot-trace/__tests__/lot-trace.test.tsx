import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { LOT_TRACE_PERMISSIONS } from "@/constants/permissions";
import { apiError, bePage, mockApi, renderScreen } from "@/test/api-screen";

import { LotTraceDetail, LotTraceList } from "..";
import { lotDetailHref, originText } from "../selectors";

import type { PermissionCode } from "@/lib/auth/me-permissions";

const nav = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));
vi.mock("next/navigation", () => ({
  useRouter: () => nav,
  usePathname: () => "/admin/inventory/lots",
  useSearchParams: () => new URLSearchParams(),
}));

afterEach(() => {
  vi.restoreAllMocks();
  nav.push.mockReset();
});

const LOTS: PermissionCode[] = [LOT_TRACE_PERMISSIONS.viewPage, LOT_TRACE_PERMISSIONS.read];
const ORDER_ID = "0b6f1d8e-1111-4222-8333-444455556666";

const lot = {
  id: "lot-1",
  lotNumber: "PO-20261101-0001",
  sku: "LY-500",
  origin: "PRODUCTION_ORDER",
  productionOrderId: "po-1",
  productionOrderCode: "PO-20261101-0001",
  receivingWarehouseId: "wh-1",
  receivingWarehouseName: "Kho Thủ Đức",
  firstReceivedAt: "2026-11-02T03:00:00Z",
  received: 1000,
  onHand: 400,
  available: 300,
  held: 100,
};
const trace = (overrides: Record<string, unknown> = {}) => ({
  lot: { ...lot, ...overrides },
  balances: [
    { warehouseName: "Kho Thủ Đức", locationCode: "A-01-01", quantity: 300 },
    { warehouseName: "Kho Thủ Đức", locationCode: "B-02-03", hiddenDuringCount: true },
  ],
  holds: [{ orderId: "ord-2", orderNumber: "SO-20261120-0002", quantity: 100 }],
  orders: [{ orderId: "ord-1", orderNumber: "SO-20261110-0001", picked: 600, putBack: 50 }],
});
const params = (spy: ReturnType<typeof mockApi>["get"], url: string) =>
  spy.mock.calls
    .filter(([called]) => called === url)
    .map(([, config]) => {
      const p = (config as { params?: URLSearchParams | Record<string, string> } | undefined)
        ?.params;
      return p instanceof URLSearchParams ? Object.fromEntries(p) : (p ?? {});
    });

describe("Truy xuất lô — thuần", () => {
  it("nguồn gốc: Đơn sản xuất {mã} hoặc UNTRACED → Chưa truy được nguồn gốc", () => {
    expect(originText(lot as never)).toBe("Đơn sản xuất PO-20261101-0001");
    expect(originText({ ...lot, origin: "UNTRACED" } as never)).toBe("Chưa truy được nguồn gốc");
    expect(lotDetailHref("lot-1", "wh-1")).toBe("/admin/inventory/lots/lot-1?warehouseId=wh-1");
  });
});

describe("Truy xuất lô — danh sách (§E10)", () => {
  it("Sale có quyền: mở từ trang đơn → gửi orderId trên URL cùng các lọc khác, chip đơn bỏ được", async () => {
    const api = mockApi(
      "SALES_STAFF",
      { get: { "/inventory/lots": () => bePage([lot]) } },
      { extra: LOTS },
    );
    renderScreen(
      <LotTraceList />,
      "SALES_STAFF",
      `?orderId=${ORDER_ID}&sku=LY-500&from=2026-11-01`,
    );
    const row = (await screen.findByText("LY-500", { selector: "td *" })).closest(
      "tr",
    ) as HTMLElement;
    expect(within(row).getByText("Đơn sản xuất PO-20261101-0001")).toBeInTheDocument();
    expect(within(row).getByText("400 cái")).toBeInTheDocument();
    expect(params(api.get, "/inventory/lots")[0]).toEqual({
      orderId: ORDER_ID,
      sku: "LY-500",
      from: "2026-11-01",
      page: "0",
      size: "15",
    });
    expect(screen.getByText(/Đơn:/)).toBeInTheDocument();
    await userEvent.click(row);
    expect(nav.push).toHaveBeenCalledWith("/admin/inventory/lots/lot-1");
    await userEvent.click(screen.getByRole("button", { name: "Bỏ lọc đơn" }));
    expect(screen.queryByText(/Đơn:/)).not.toBeInTheDocument();
  });

  it("Quản lý kho lọc theo kho: chi tiết mở kèm warehouseId", async () => {
    const api = mockApi(
      "WAREHOUSE_MANAGER",
      {
        get: {
          "/inventory/lots": () => bePage([lot]),
          "/warehouses": () => bePage([{ id: "wh-1", prefix: "HCM", name: "Kho Thủ Đức" }]),
        },
      },
      { extra: LOTS },
    );
    renderScreen(<LotTraceList />, "WAREHOUSE_MANAGER", "?warehouseId=wh-1");
    await userEvent.click(await screen.findByText("PO-20261101-0001", { selector: "td *" }));
    expect(nav.push).toHaveBeenCalledWith("/admin/inventory/lots/lot-1?warehouseId=wh-1");
    expect(params(api.get, "/inventory/lots")[0]).toMatchObject({ warehouseId: "wh-1" });
  });

  it("Kế toán (không có quyền truy xuất lô) → bị chặn, không gọi BE", async () => {
    const api = mockApi("ACCOUNTANT", { get: { "/inventory/lots": () => bePage([lot]) } });
    renderScreen(<LotTraceList />, "ACCOUNTANT");
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(params(api.get, "/inventory/lots")).toHaveLength(0);
  });
});

describe("Truy xuất lô — chi tiết (§E10)", () => {
  it("nguồn gốc dẫn tới Đơn sản xuất; vị trí đang kiểm kê hiện 'Đang kiểm kê'; đơn 'Đã lấy hàng' / 'Đã trả lại kệ'", async () => {
    const api = mockApi(
      "SALES_STAFF",
      { get: { "/inventory/lots/lot-1": () => trace() } },
      { extra: LOTS },
    );
    renderScreen(<LotTraceDetail lotId="lot-1" />, "SALES_STAFF", "?warehouseId=wh-1");
    const origin = await screen.findByRole("link", { name: "Đơn sản xuất PO-20261101-0001" });
    expect(origin).toHaveAttribute("href", "/admin/production-orders/po-1");
    expect(screen.getByText("Đang kiểm kê")).toBeInTheDocument();
    expect(screen.getByText("300 cái", { selector: "td *" })).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "Đã lấy hàng" })).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "Đã trả lại kệ" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "SO-20261110-0001" })).toHaveAttribute(
      "href",
      "/admin/orders/ord-1",
    );
    expect(screen.queryByText(/khách đã nhận/i)).not.toBeInTheDocument();
    expect(params(api.get, "/inventory/lots/lot-1")[0]).toEqual({ warehouseId: "wh-1" });
  });

  it("lô tồn đầu kỳ (UNTRACED) → 'Chưa truy được nguồn gốc', không có link", async () => {
    mockApi(
      "WAREHOUSE_MANAGER",
      {
        get: {
          "/inventory/lots/lot-1": () =>
            trace({ origin: "UNTRACED", productionOrderId: undefined }),
        },
      },
      { extra: LOTS },
    );
    renderScreen(<LotTraceDetail lotId="lot-1" />, "WAREHOUSE_MANAGER");
    expect(await screen.findByText("Chưa truy được nguồn gốc")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Đơn sản xuất/ })).not.toBeInTheDocument();
  });

  it("tab Sổ biến động (?tab=movements) đọc /movements", async () => {
    const api = mockApi(
      "SALES_STAFF",
      {
        get: {
          "/inventory/lots/lot-1": () => trace(),
          "/inventory/lots/lot-1/movements": () =>
            bePage([
              {
                movementId: "mv-1",
                occurredAt: "2026-11-02T03:00:00Z",
                movementType: "RECEIPT",
                units: 1000,
                lpn: "LPN-9",
              },
              {
                movementId: "mv-2",
                occurredAt: "2026-11-03T03:00:00Z",
                movementType: "NEW_KIND",
                units: 10,
                lpn: "LPN-10",
              },
            ]),
        },
      },
      { extra: LOTS },
    );
    renderScreen(<LotTraceDetail lotId="lot-1" />, "SALES_STAFF", "?tab=movements");
    expect(await screen.findByText("LPN-9")).toBeInTheDocument();
    // Loại biến động đọc tên tiếng Việt từ constants (BO1-11); mã BE mới chưa biết thì hiện nguyên mã
    expect(screen.getByRole("cell", { name: "Nhập hàng" })).toBeInTheDocument();
    expect(screen.queryByRole("cell", { name: "RECEIPT" })).not.toBeInTheDocument();
    expect(screen.getByRole("cell", { name: "NEW_KIND" })).toBeInTheDocument();
    expect(params(api.get, "/inventory/lots/lot-1/movements")[0]).toEqual({
      page: "0",
      size: "15",
    });
  });

  it("404 → không tìm thấy lô, có link về danh sách", async () => {
    mockApi(
      "SALES_STAFF",
      {
        get: {
          "/inventory/lots/lot-x": () => {
            throw apiError(404, "NOT_FOUND");
          },
        },
      },
      { extra: LOTS },
    );
    renderScreen(<LotTraceDetail lotId="lot-x" />, "SALES_STAFF");
    expect(await screen.findByText("Không tìm thấy lô")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Về danh sách lô" })).toHaveAttribute(
      "href",
      "/admin/inventory/lots",
    );
  });

  it("Kế toán không có quyền → bị chặn, không gọi BE", async () => {
    const api = mockApi("ACCOUNTANT", { get: { "/inventory/lots/lot-1": () => trace() } });
    renderScreen(<LotTraceDetail lotId="lot-1" />, "ACCOUNTANT");
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(params(api.get, "/inventory/lots/lot-1")).toHaveLength(0);
  });
});
