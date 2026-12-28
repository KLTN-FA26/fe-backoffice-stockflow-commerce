import { screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { installApi, renderApp } from "../product-test-utils";
import { CustomerSkuImpact } from "./CustomerSkuImpact";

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
    expect(screen.queryByRole("link")).toBeNull();
  });

  it("cả sản phẩm → kèm link tới danh sách SKU khách đã lọc theo sản phẩm, mở tab mới", async () => {
    installApi({
      permissions: ["product-variants:READ"],
      get: (url) => (url === `/products/${PRODUCT}/customer-skus` ? page([row({})]) : undefined),
    });
    renderApp(<CustomerSkuImpact productId={PRODUCT} enabled consequence="x" />);
    const link = await screen.findByRole("link", { name: "Xem các SKU này" });
    expect(link).toHaveAttribute("href", `/admin/customer-skus?kProductId=${PRODUCT}`);
    expect(link).toHaveAttribute("target", "_blank");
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
