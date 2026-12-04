import { screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ADMIN_ROUTES, UI_LABELS } from "@/constants";
import { PERMISSION_UI } from "@/constants/permissions";
import { ApiError } from "@/lib/api/error";

import { ITEM_PERMISSION_SETS, mockApiGet, renderInventoryScreen } from "../__fixtures__/render";
import { InventoryItemDetail } from "./detail/InventoryItemDetail";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

afterEach(() => vi.restoreAllMocks());

const L = UI_LABELS.inventoryItem;
const ITEM_URL = "/inventory/items/item-1";

/** BE `InventoryItemResponse` sau BE #396/#490 — logistics chỉ còn đơn vị tính, mã vạch (docs 01 BR-03, Q9). */
const item = (over: Record<string, unknown> = {}, logistics: Record<string, unknown> = {}) => ({
  id: "item-1",
  sku: "TSHIRT-RED-M",
  version: 3,
  logistics: {
    unitOfMeasure: "PCS",
    barcode: "8930000000011",
    ...logistics,
  },
  ...over,
});

/** Sản phẩm / biến thể / khách sở hữu của SKU — BE #571 trả ngay trong chi tiết. */
const owned = () =>
  item({
    productName: "Áo thun in logo",
    variantName: "Áo thun in logo · TSHIRT-M",
    customerSkuId: "csku-1",
    ownerCustomerId: "cus-1",
    ownerCustomerName: "Công ty Cà phê A",
    ownerCustomerCode: "0312345678",
  });

const mockGet = (permissions = ITEM_PERMISSION_SETS.editor, handler = owned) =>
  mockApiGet(permissions, { [ITEM_URL]: handler });
const itemGets = (get: ReturnType<typeof mockApiGet>) =>
  get.mock.calls.filter(([url]) => url === ITEM_URL);

describe("InventoryItemDetail", () => {
  it("header: tên biến thể làm tiêu đề, SKU ở dòng dưới; không khung Logistics, không tab Chính sách tồn, không nút sửa", async () => {
    mockGet();
    renderInventoryScreen(<InventoryItemDetail id="item-1" />);

    // Tên biến thể đã gồm tên sản phẩm → làm tiêu đề, không lặp tên sản phẩm
    expect(
      await screen.findByRole("heading", { level: 1, name: "Áo thun in logo · TSHIRT-M" }),
    ).toBeInTheDocument();
    expect(screen.getByText("TSHIRT-RED-M")).toBeInTheDocument();
    expect(screen.queryByText("Áo thun in logo")).toBeNull();
    // Khung Logistics (đơn vị tính, mã vạch) đã bỏ khỏi trang — xem ở biến thể sản phẩm
    expect(screen.queryByRole("region", { name: L.logisticsTitle })).toBeNull();
    expect(screen.queryByText("8930000000011")).toBeNull();
    // BE #396: hồ sơ không còn khối lượng / kích thước / kiện — số đo ở quy cách thùng
    expect(screen.queryByText(/\d kg|\d cm/)).toBeNull();
    // Chính sách tồn cố định (docs 01 BR-17) không còn là tab — không có gì để xem / chỉnh trên trang
    expect(screen.queryByRole("tab", { name: "Chính sách tồn" })).toBeNull();
    expect(screen.queryByText("FIFO — nhập trước xuất trước")).toBeNull();
    // Chỉ xem: logistics sửa ở biến thể sản phẩm
    expect(screen.queryByRole("button", { name: /Sửa/ })).toBeNull();
  });

  it("BE #571: đầu trang hiện khách sở hữu (tên, mã), link sang chi tiết khách", async () => {
    mockGet(ITEM_PERMISSION_SETS.readOnly);
    renderInventoryScreen(<InventoryItemDetail id="item-1" />);

    const owner = await screen.findByRole("link", { name: "Công ty Cà phê A" });
    expect(owner).toHaveAttribute("href", ADMIN_ROUTES.customers.detail("cus-1"));
    expect(screen.getByText("0312345678")).toBeInTheDocument();
  });

  it("BE #571: mã không thuộc khách nào (hoặc BE cũ chưa trả) → không có dòng khách hàng", async () => {
    mockGet(ITEM_PERMISSION_SETS.readOnly, () => item());
    renderInventoryScreen(<InventoryItemDetail id="item-1" />);

    expect(await screen.findByRole("heading", { level: 1 })).toBeInTheDocument();
    expect(screen.queryByText(L.owner.customer)).toBeNull();
    expect(screen.queryByRole("link", { name: "Công ty Cà phê A" })).toBeNull();
  });

  it("đưa SKU của hồ sơ (không phải id) vào khe tồn; tab tồn đầu tiên mở sẵn, không còn tab chính sách tồn", async () => {
    mockGet(ITEM_PERMISSION_SETS.readOnly);
    const stockSlot = vi.fn((sku: string) => [
      { value: "stock", label: "Tồn theo kho", content: <p>Tồn của {sku}</p> },
    ]);
    renderInventoryScreen(<InventoryItemDetail id="item-1" stockSlot={stockSlot} />);

    expect(await screen.findByText("Tồn của TSHIRT-RED-M")).toBeInTheDocument();
    expect(stockSlot).toHaveBeenCalledWith("TSHIRT-RED-M");
    expect(screen.getByRole("tab", { name: "Tồn theo kho" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    expect(screen.getAllByRole("tab")).toHaveLength(1);
  });

  it("chỉ xem: kể cả người có UPDATE cũng không có nút sửa logistics (sửa ở biến thể)", async () => {
    mockGet(ITEM_PERMISSION_SETS.editor);
    renderInventoryScreen(<InventoryItemDetail id="item-1" />);

    expect(await screen.findByRole("heading", { level: 1 })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: L.editLogistics })).toBeNull();
  });

  it("không có quyền → câu không có quyền, không GET item", async () => {
    const get = mockGet(ITEM_PERMISSION_SETS.none);
    renderInventoryScreen(<InventoryItemDetail id="item-1" />);

    expect(await screen.findByText(PERMISSION_UI.deniedTitle)).toBeInTheDocument();
    expect(itemGets(get)).toHaveLength(0);
  });

  it("chỉ VIEW_PAGE (thiếu READ) → báo không có quyền xem dữ liệu, không GET item", async () => {
    const get = mockGet(ITEM_PERMISSION_SETS.viewOnly);
    renderInventoryScreen(<InventoryItemDetail id="item-1" />);

    expect(await screen.findByText(UI_LABELS.loadError.noReadTitle)).toBeInTheDocument();
    expect(itemGets(get)).toHaveLength(0);
  });

  it("GET item ném 404 INVENTORY_ITEM_NOT_FOUND → câu notFound và link về danh sách", async () => {
    mockGet(ITEM_PERMISSION_SETS.editor, () => {
      throw new ApiError(404, "INVENTORY_ITEM_NOT_FOUND", "not found");
    });
    renderInventoryScreen(<InventoryItemDetail id="item-1" />);

    expect(await screen.findByText(L.notFound)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: UI_LABELS.common.backToList })).toHaveAttribute(
      "href",
      "/admin/inventory",
    );
  });
});
