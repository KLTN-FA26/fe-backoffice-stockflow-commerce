/**
 * Mục "SKU khách" của trang quy cách (BE #492 `GET /products/{id}/customer-skus?variantId=`): chỉ để xem; lọc, sắp xếp và
 * phân trang ở FE trên phần đã tải; SKU còn ACTIVE mà quy cách gốc hoặc sản phẩm chưa xuất bản thì báo không bán được
 * (docs 01 §5.1, chốt lại 2026-12-04).
 */
import { screen, within } from "@testing-library/react";
import userEvent, { PointerEventsCheckLevel } from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { installApi, renderApp } from "../../product-test-utils";
import { beVariantSchema } from "../../variant-schemas";
import { VariantCustomerSkus } from "./VariantCustomerSkus";

const PRODUCT = "32c25816-da24-fb3a-d680-c66c93570274";
const BLANK_OK = "4a54c087-33d5-abeb-8c41-b103d6a7311c";

const row = (over: Record<string, unknown>) => ({
  id: "90b49fe8-3d63-57f8-096e-0c7b820080d6",
  productId: PRODUCT,
  sku: "LY-12OZ-XANH",
  name: "Ly 12 oz logo xanh",
  ownerCustomerId: "0b7d3c1e-0000-4000-8000-0000000000c1",
  designSnapshotId: null,
  sourceVariantId: BLANK_OK,
  sourceSku: "LY-12OZ",
  status: "ACTIVE",
  unitsPerCarton: 1000,
  taxClass: "STANDARD",
  taxRate: 8,
  ownerCustomerName: "Khách hàng demo",
  ownerCustomerCode: "0312345678",
  ...over,
});
const page = (items: unknown[]) => ({
  items,
  page: 0,
  size: 20,
  totalElements: items.length,
  totalPages: 1,
  hasNext: false,
  hasPrevious: false,
});

afterEach(() => vi.restoreAllMocks());

const URL = `/products/${PRODUCT}/customer-skus`;
const ROWS = [
  row({}),
  row({
    id: "6b246983-0f50-b205-73c2-6811f46f10cb",
    sku: "LY-12OZ-TSM",
    name: "Ly trà sữa Mây",
    status: "BLOCKED",
    ownerCustomerName: "Công ty CP Trà Sữa Mây",
    ownerCustomerCode: "0399990012",
  }),
];
const VARIANT = beVariantSchema.parse({
  variantId: BLANK_OK,
  productId: PRODUCT,
  sku: "LY-12OZ",
  name: "Ly 12 oz",
  status: "PUBLISHED",
  defaultVariant: true,
  position: 0,
  version: 0,
  options: [],
  rotatable: true,
});

function setup({
  items = ROWS as unknown[],
  total = items.length,
  status = "PUBLISHED" as const,
  productPublished = true,
  permissions = ["product-variants:READ"],
  searchParams = "",
}: {
  items?: unknown[];
  total?: number;
  status?: "PUBLISHED" | "UNPUBLISHED";
  productPublished?: boolean;
  permissions?: string[];
  searchParams?: string;
} = {}) {
  const api = installApi({
    permissions,
    get: (url) => (url === URL ? { ...page(items), size: 200, totalElements: total } : undefined),
  });
  renderApp(
    <VariantCustomerSkus
      productId={PRODUCT}
      variant={{ ...VARIANT, status }}
      productPublished={productPublished}
    />,
    { searchParams },
  );
  return { ...api, user: userEvent.setup({ pointerEventsCheck: PointerEventsCheckLevel.Never }) };
}
const skus = () =>
  within(screen.getByRole("table"))
    .getAllByRole("row")
    .slice(1)
    .map((line) => ROWS.find(({ sku }) => within(line).queryByText(sku))?.sku);

describe("VariantCustomerSkus", () => {
  it("chỉ hỏi SKU của quy cách này; có khách, không có cột quy cách gốc và cột thao tác", async () => {
    const { get } = setup();
    expect(await screen.findByRole("heading", { name: "SKU khách (2)" })).toBeInTheDocument();
    expect(screen.getByText("Khách hàng demo")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "LY-12OZ-XANH" })).toHaveAttribute(
      "href",
      "/admin/customer-skus/90b49fe8-3d63-57f8-096e-0c7b820080d6",
    );
    expect(screen.getAllByRole("columnheader")).toHaveLength(3);
    expect(get).toHaveBeenCalledWith(
      URL,
      expect.objectContaining({ params: { variantId: BLANK_OK, page: 0, size: 200 } }),
    );
  });

  it.each([
    ["UNPUBLISHED" as const, true, "Không bán được: quy cách gốc chưa xuất bản"],
    ["PUBLISHED" as const, false, "Không bán được: sản phẩm chưa xuất bản"],
  ])(
    "quy cách %s, sản phẩm xuất bản %s → '%s' chỉ ở SKU đang dùng",
    async (status, productPublished, text) => {
      setup({ status, productPublished });
      await screen.findByRole("table");
      expect(screen.getAllByText(text)).toHaveLength(1);
      expect(screen.getByText("LY-12OZ-XANH").closest("tr")).toHaveTextContent(text);
    },
  );

  it("lọc khách không dấu trên header thu hẹp dòng, không gọi lại API; bỏ lọc trả lại đủ dòng", async () => {
    const { get, user } = setup();
    await screen.findByRole("table");
    const calls = () => get.mock.calls.filter(([url]) => url === URL).length;
    const before = calls();
    await user.click(screen.getByRole("button", { name: "Lọc Khách hàng" }));
    await user.type(screen.getByPlaceholderText("Tìm theo tên, mã khách…"), "tra sua");
    expect(skus()).toEqual(["LY-12OZ-TSM"]);
    await user.click(screen.getByRole("button", { name: "Xoá" }));
    expect(skus()).toHaveLength(2);
    expect(calls()).toBe(before);
  });

  it("lọc từ link không khớp → giữ header, 'Bỏ bộ lọc' trả lại dòng", async () => {
    const { user } = setup({ searchParams: "?csStatus=OBSOLETE" });
    expect(await screen.findByText("Không tìm thấy kết quả")).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: /Trạng thái/ })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Bỏ bộ lọc" }));
    expect(skus()).toHaveLength(2);
  });

  it("chưa có SKU → nói mã do Điều phối nhập khi duyệt, không phải sinh tự động", async () => {
    setup({ items: [] });
    expect(await screen.findByText("Chưa có SKU khách")).toBeInTheDocument();
    expect(screen.getByText(/Điều phối nhập mã lúc duyệt/)).toBeInTheDocument();
  });

  it("nhiều hơn phần tải được → nói rõ phạm vi", async () => {
    setup({ total: 230 });
    expect(await screen.findByText(/Đang xem 2 \/ 230 SKU/)).toBeInTheDocument();
  });

  it("thiếu quyền xem quy cách → không có mục, không gọi máy chủ", () => {
    const { get } = setup({ permissions: [] });
    expect(screen.queryByText(/SKU khách/)).toBeNull();
    expect(get).not.toHaveBeenCalledWith(URL, expect.anything());
  });
});
