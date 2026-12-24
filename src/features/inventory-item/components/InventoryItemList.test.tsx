import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { UI_LABELS } from "@/constants";
import { PERMISSION_UI } from "@/constants/permissions";
import { WorkspaceWarehouseProvider } from "@/lib/workspace";

import {
  ITEM_PERMISSION_SETS,
  itemsPage,
  mockApiGet,
  renderInventoryScreen,
  summaryItem,
} from "../__fixtures__/render";
import { InventoryItemList } from "./InventoryItemList";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

const L = UI_LABELS.inventoryItem;
const ITEMS = "/inventory/items";

type Get = ReturnType<typeof mockApiGet>;
const itemCalls = (get: Get) => get.mock.calls.filter(([url]) => url === ITEMS);
const lastParams = (get: Get) => {
  const calls = itemCalls(get);
  return calls[calls.length - 1]?.[1]?.params as Record<string, unknown> | undefined;
};

describe("InventoryItemList", () => {
  it("không có quyền VIEW_PAGE → màn từ chối của PermissionBoundary, không gọi /inventory/items", async () => {
    const get = mockApiGet(ITEM_PERMISSION_SETS.none, { [ITEMS]: () => itemsPage() });
    renderInventoryScreen(<InventoryItemList />);

    expect(await screen.findByText(PERMISSION_UI.deniedTitle)).toBeInTheDocument();
    expect(itemCalls(get)).toHaveLength(0);
  });

  it("chỉ VIEW_PAGE → báo không có quyền xem dữ liệu, không gọi API", async () => {
    const get = mockApiGet(ITEM_PERMISSION_SETS.viewOnly, { [ITEMS]: () => itemsPage() });
    renderInventoryScreen(<InventoryItemList />);

    expect(await screen.findByText(UI_LABELS.loadError.noReadTitle)).toBeInTheDocument();
    expect(itemCalls(get)).toHaveLength(0);
  });

  it("trong tab Kho → link chi tiết ở lại trong kho (/warehouse-map/{kho}/stock/{id})", async () => {
    mockApiGet(ITEM_PERMISSION_SETS.readOnly, { [ITEMS]: () => itemsPage([summaryItem()]) });
    renderInventoryScreen(
      <WorkspaceWarehouseProvider value={{ id: "w-1", prefix: "BDG", name: "Kho Bình Dương" }}>
        <InventoryItemList />
      </WorkspaceWarehouseProvider>,
    );

    const link = await screen.findByRole("link", { name: "TSHIRT-RED-M" });
    expect(link).toHaveAttribute("href", `/admin/warehouse-map/BDG/stock/${summaryItem().id}`);
  });

  it('không có quyền đọc tồn → BE bỏ mọi field tồn: cột tồn hiện "—", không phải 0', async () => {
    mockApiGet(ITEM_PERMISSION_SETS.readOnly, {
      [ITEMS]: () => itemsPage([summaryItem(), summaryItem({ id: "2", sku: "MUG-WHITE" })]),
    });
    renderInventoryScreen(<InventoryItemList />);

    const link = await screen.findByRole("link", { name: "TSHIRT-RED-M" });
    expect(link).toHaveAttribute("href", expect.stringContaining("/admin/inventory/"));
    expect(screen.getByText("MUG-WHITE")).toBeInTheDocument();
    for (const header of [L.field.sku, L.field.onHand, L.field.available, L.field.atp]) {
      expect(screen.getAllByText(header).length).toBeGreaterThan(0);
    }
    expect(screen.queryByText("0")).toBeNull();
    expect(screen.queryByRole("button", { name: "Lọc trạng thái" })).toBeNull();
  });

  it("có quyền đọc tồn → tên SKU, tồn + số thùng, theo trạng thái, kho, lô (đúng hình BE #555)", async () => {
    mockApiGet(ITEM_PERMISSION_SETS.stockReader, {
      [ITEMS]: () =>
        itemsPage([
          summaryItem({
            sku: "HOPM-MIQ",
            variantName: "Hộp giấy cỡ M - Mì Quảng Hội An Xưa",
            onHand: 10500,
            available: 9900,
            reserved: 0,
            allocated: 0,
            atp: 0,
            onHandCartons: 35,
            availableCartons: 33,
            atpCartons: 0,
            byStatus: { AVAILABLE: 9900, QUARANTINE: 600 },
            warehouses: [{ code: "BDG", name: "Kho Bình Dương", onHand: 10500, atp: 0 }],
            lotCount: 3,
            oldestLotReceivedAt: "2026-11-02T02:00:00Z",
            lastMovementAt: "2026-11-27T03:17:00Z",
          }),
        ]),
    });
    renderInventoryScreen(<InventoryItemList />);

    expect(await screen.findByText("Hộp giấy cỡ M - Mì Quảng Hội An Xưa")).toBeInTheDocument();
    expect(screen.getByText("10.500")).toBeInTheDocument();
    expect(screen.getByText(L.cell.cartons(35))).toBeInTheDocument();
    expect(screen.getByText(L.cell.warehouseQty("BDG", 10500))).toBeInTheDocument();
    expect(screen.getByText("600")).toBeInTheDocument();
    // Lô ẩn sẵn cho bảng vừa màn 1440 — bật ở "Chọn cột hiển thị"
    expect(screen.queryByText(L.cell.lots(3))).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Chọn cột hiển thị" }));
    await userEvent.click(screen.getByRole("option", { name: L.field.lots }));
    expect(screen.getByText(L.cell.lots(3))).toBeInTheDocument();
  });

  it("tab Kho + quyền đọc tồn → gửi warehouse = prefix, không có cột Kho; thiếu quyền → không gửi (tránh 403)", async () => {
    const inTab = (
      <WorkspaceWarehouseProvider value={{ id: "w-1", prefix: "BDG", name: "Kho Bình Dương" }}>
        <InventoryItemList />
      </WorkspaceWarehouseProvider>
    );
    const get = mockApiGet(ITEM_PERMISSION_SETS.stockReader, { [ITEMS]: () => itemsPage() });
    const { unmount } = renderInventoryScreen(inTab);
    await screen.findByText("TSHIRT-RED-M");
    expect(lastParams(get)).toMatchObject({ warehouse: "BDG" });
    expect(screen.queryByText(L.field.warehouses)).toBeNull();
    unmount();
    vi.restoreAllMocks();

    const get2 = mockApiGet(ITEM_PERMISSION_SETS.readOnly, { [ITEMS]: () => itemsPage() });
    renderInventoryScreen(inTab);
    await screen.findByText("TSHIRT-RED-M");
    expect(lastParams(get2)).not.toHaveProperty("warehouse");
  });

  it('bấm tiêu đề cột Tồn → sort BE "onHand,asc" rồi "onHand,desc" (property,direction — BE #556)', async () => {
    const get = mockApiGet(ITEM_PERMISSION_SETS.stockReader, { [ITEMS]: () => itemsPage() });
    renderInventoryScreen(<InventoryItemList />);
    await screen.findByText("TSHIRT-RED-M");

    await userEvent.click(screen.getByRole("button", { name: new RegExp(`^${L.field.onHand}`) }));
    await vi.waitFor(() => expect(lastParams(get)).toMatchObject({ sort: "onHand,asc", page: 0 }));
    await userEvent.click(screen.getByRole("button", { name: new RegExp(`^${L.field.onHand}`) }));
    await vi.waitFor(() => expect(lastParams(get)).toMatchObject({ sort: "onHand,desc" }));
  });

  it("lọc còn hàng (Bộ lọc → Tồn kho) → gửi inStock=true về trang 1, có chip; X bỏ lọc", async () => {
    const get = mockApiGet(ITEM_PERMISSION_SETS.stockReader, { [ITEMS]: () => itemsPage() });
    renderInventoryScreen(<InventoryItemList />, "?page=2");
    await screen.findByText("TSHIRT-RED-M");

    await userEvent.click(screen.getByRole("button", { name: /^Bộ lọc/ }));
    await userEvent.click(await screen.findByRole("option", { name: L.inStock.option }));
    await vi.waitFor(() => expect(lastParams(get)).toMatchObject({ inStock: true, page: 0 }));

    await userEvent.keyboard("{Escape}");
    await userEvent.click(screen.getByRole("button", { name: `Xoá ${L.inStock.chip}` }));
    await vi.waitFor(() => expect(lastParams(get)).not.toHaveProperty("inStock"));
  });

  it("thiếu quyền đọc tồn → không có lọc còn hàng; ?inStock=true trên URL bị bỏ qua (tránh 403)", async () => {
    const get = mockApiGet(ITEM_PERMISSION_SETS.readOnly, { [ITEMS]: () => itemsPage() });
    renderInventoryScreen(<InventoryItemList />, "?inStock=true");
    await screen.findByText("TSHIRT-RED-M");
    expect(lastParams(get)).not.toHaveProperty("inStock");
    expect(screen.queryByRole("button", { name: /^Bộ lọc/ })).toBeNull();
  });

  it("tìm theo SKU / mã vạch → GET chỉ kèm q và page=0 (BE không còn lọc lưu kho / chính sách)", async () => {
    const get = mockApiGet(ITEM_PERMISSION_SETS.readOnly, { [ITEMS]: () => itemsPage() });
    renderInventoryScreen(<InventoryItemList />, "?page=3");
    await screen.findByText("TSHIRT-RED-M");

    await userEvent.type(screen.getByPlaceholderText(L.searchPlaceholder), "TSHIRT");

    await vi.waitFor(() => expect(lastParams(get)).toMatchObject({ q: "TSHIRT", page: 0 }));
    expect(lastParams(get)).not.toHaveProperty("storageClass");
    expect(lastParams(get)).not.toHaveProperty("policyConfigured");
  });

  it("rỗng không lọc → noItems; rỗng có lọc → noResults + Bỏ bộ lọc", async () => {
    mockApiGet(ITEM_PERMISSION_SETS.readOnly, { [ITEMS]: () => itemsPage([]) });
    const { unmount } = renderInventoryScreen(<InventoryItemList />);
    expect(await screen.findByText(L.empty.noItems)).toBeInTheDocument();
    unmount();

    renderInventoryScreen(<InventoryItemList />, "?q=khongco");
    expect(await screen.findByText(L.empty.noResults)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: L.empty.clearFilters })).toBeInTheDocument();
  });

  it("trang vượt quá dữ liệu (?page=5, total > 0, items rỗng) → invalidPage + nút về trang 1", async () => {
    mockApiGet(ITEM_PERMISSION_SETS.readOnly, { [ITEMS]: () => itemsPage([], 7) });
    renderInventoryScreen(<InventoryItemList />, "?page=5");

    expect(await screen.findByText(L.invalidPage)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: L.empty.firstPage })).toBeInTheDocument();
  });
});
