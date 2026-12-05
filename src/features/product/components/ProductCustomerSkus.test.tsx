/**
 * Tab "SKU khách" của trang sản phẩm (BE #492 `GET /products/{id}/customer-skus`): ai có SKU riêng trên sản phẩm, quy
 * cách gốc nào, và SKU nào không bán được vì quy cách gốc hoặc sản phẩm chưa xuất bản (docs 01 §5.1, chốt lại
 * 2026-12-04, vòng đời mới; BE `VARIANT_NOT_PUBLISHED` / `PRODUCT_NOT_PUBLISHED`).
 */
import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { installApi, renderApp } from "../product-test-utils";
import { CustomerSkuImpact } from "./CustomerSkuImpact";
import { ProductCustomerSkus } from "./ProductCustomerSkus";

const PRODUCT = "32c25816-da24-fb3a-d680-c66c93570274";
const BLANK_OK = "4a54c087-33d5-abeb-8c41-b103d6a7311c";
const BLANK_BLOCKED = "5b54c087-33d5-abeb-8c41-b103d6a7311d";
const VARIANTS = [
  { variantId: BLANK_OK, sku: "LY-12OZ", status: "PUBLISHED" as const },
  { variantId: BLANK_BLOCKED, sku: "LY-16OZ", status: "UNPUBLISHED" as const },
];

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

describe("ProductCustomerSkus — SKU riêng của khách trên sản phẩm", () => {
  it("liệt kê SKU kèm chủ SKU; SKU còn ACTIVE trên quy cách gốc chưa xuất bản thì báo không bán được", async () => {
    const { get } = installApi({
      permissions: ["product-variants:READ"],
      get: (url) =>
        url === `/products/${PRODUCT}/customer-skus`
          ? page([
              row({}),
              row({
                id: "6b246983-0f50-b205-73c2-6811f46f10cb",
                sku: "LY-16OZ-TSM",
                sourceVariantId: BLANK_BLOCKED,
                sourceSku: "LY-16OZ",
                ownerCustomerName: "Công ty CP Trà Sữa Mây",
                ownerCustomerCode: "0399990012",
              }),
            ])
          : undefined,
    });
    renderApp(<ProductCustomerSkus productId={PRODUCT} variants={VARIANTS} canRead />);

    const table = await screen.findByRole("table");
    expect(within(table).getByRole("link", { name: "Khách hàng demo" })).toBeInTheDocument();
    expect(within(table).getByText("0312345678")).toBeInTheDocument();
    const blocked = within(table).getByText("LY-16OZ-TSM").closest("tr");
    expect(blocked).toHaveTextContent("Không bán được: quy cách gốc chưa xuất bản");
    const ok = within(table).getByText("LY-12OZ-XANH").closest("tr");
    expect(ok).not.toHaveTextContent("Không bán được");
    expect(get).toHaveBeenCalledWith(
      `/products/${PRODUCT}/customer-skus`,
      expect.objectContaining({ params: { page: 0, size: 20 } }),
    );
  });

  it("sản phẩm chưa xuất bản → mọi SKU còn ACTIVE đều báo không bán được, kể cả trên quy cách gốc đã xuất bản", async () => {
    installApi({
      permissions: ["product-variants:READ"],
      get: (url) => (url === `/products/${PRODUCT}/customer-skus` ? page([row({})]) : undefined),
    });
    renderApp(
      <ProductCustomerSkus
        productId={PRODUCT}
        variants={VARIANTS}
        productStatus="Unpublished"
        canRead
      />,
    );
    const table = await screen.findByRole("table");
    expect(within(table).getByText("LY-12OZ-XANH").closest("tr")).toHaveTextContent(
      "Không bán được: sản phẩm chưa xuất bản",
    );
  });

  it("lọc theo quy cách gốc trên URL → gửi `variantId` cho BE", async () => {
    const { get } = installApi({
      permissions: ["product-variants:READ"],
      get: (url) => (url === `/products/${PRODUCT}/customer-skus` ? page([row({})]) : undefined),
    });
    renderApp(<ProductCustomerSkus productId={PRODUCT} variants={VARIANTS} canRead />, {
      searchParams: `?csVariant=${BLANK_OK}`,
    });
    await screen.findByRole("table");
    await waitFor(() =>
      expect(get).toHaveBeenCalledWith(
        `/products/${PRODUCT}/customer-skus`,
        expect.objectContaining({ params: { page: 0, size: 20, variantId: BLANK_OK } }),
      ),
    );
  });

  it("chưa có SKU riêng → giữ bảng, báo trong thân bảng", async () => {
    installApi({
      permissions: ["product-variants:READ"],
      get: (url) => (url === `/products/${PRODUCT}/customer-skus` ? page([]) : undefined),
    });
    renderApp(<ProductCustomerSkus productId={PRODUCT} variants={VARIANTS} canRead />);
    expect(await screen.findByText("Chưa có SKU riêng của khách")).toBeInTheDocument();
    expect(screen.getByRole("table")).toBeInTheDocument();
  });

  it("thiếu quyền đọc biến thể → không gọi BE", () => {
    const { get } = installApi({ permissions: [] });
    renderApp(<ProductCustomerSkus productId={PRODUCT} variants={VARIANTS} canRead={false} />);
    expect(get).not.toHaveBeenCalledWith(`/products/${PRODUCT}/customer-skus`, expect.anything());
  });
});

describe("CustomerSkuImpact — số SKU khách trong hộp xác nhận", () => {
  it("có SKU trên quy cách → nói số lượng và hậu quả", async () => {
    installApi({
      permissions: ["product-variants:READ"],
      get: (url) =>
        url === `/products/${PRODUCT}/customer-skus`
          ? { ...page([row({})]), size: 1, totalElements: 3, totalPages: 3, hasNext: true }
          : undefined,
    });
    renderApp(
      <CustomerSkuImpact
        productId={PRODUCT}
        variantId={BLANK_OK}
        enabled
        consequence="vẽ trên quy cách này sẽ không báo giá, lên đơn được."
      />,
    );
    expect(
      await screen.findByText(/3 SKU riêng của khách vẽ trên quy cách này/),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Xem danh sách" })).toHaveAttribute(
      "href",
      expect.stringContaining(`tab=customerSkus&csVariant=${BLANK_OK}`),
    );
  });

  it("không có SKU nào → không hiện gì", async () => {
    const { get } = installApi({
      permissions: ["product-variants:READ"],
      get: (url) => (url === `/products/${PRODUCT}/customer-skus` ? page([]) : undefined),
    });
    const { container } = renderApp(
      <CustomerSkuImpact productId={PRODUCT} enabled consequence="x" />,
    );
    await waitFor(() =>
      expect(get).toHaveBeenCalledWith(`/products/${PRODUCT}/customer-skus`, expect.anything()),
    );
    await waitFor(() => expect(container).not.toHaveTextContent("Đang kiểm tra"));
    expect(container).not.toHaveTextContent("SKU riêng");
  });
});
