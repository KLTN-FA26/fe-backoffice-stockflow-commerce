import { afterEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";

import {
  discontinueProduct,
  getProduct,
  listBrands,
  listCategories,
  listProducts,
  publishProduct,
  unpublishProduct,
  updateProduct,
} from "./api";
import { productKeys } from "./queries";

afterEach(() => vi.restoreAllMocks());

const backendProduct = {
  productId: "11111111-1111-4111-8111-111111111111",
  code: "CHAIR-01",
  name: "Ghế",
  slug: null,
  brandId: "33333333-3333-4333-8333-333333333333",
  brandName: "StockFlow",
  categoryId: null,
  shortDescription: null,
  description: null,
  taxClass: "STANDARD",
  kind: "CUSTOMIZABLE",
  status: "DRAFT",
  version: 3,
  createdAt: "2026-01-01T00:00:00Z",
  createdBy: "system",
  publishedAt: null,
  discontinuedAt: null,
};

function backendPage() {
  return {
    items: [],
    page: 2,
    size: 15,
    totalElements: 47,
    totalPages: 4,
    hasNext: true,
    hasPrevious: true,
  };
}

describe("product API contract", () => {
  it("uses the backend zero-based pagination contract without hidden conversion", async () => {
    const get = vi.spyOn(api, "get").mockResolvedValueOnce({ data: backendPage() });

    const result = await listProducts({ page: 2, size: 15, q: "  office chair  " });
    const params = get.mock.calls[0]?.[1]?.params as URLSearchParams;

    expect(params.get("q")).toBe("office chair");
    expect(params.get("page")).toBe("2");
    expect(params.get("size")).toBe("15");
    expect(result).toEqual(backendPage());
  });

  it("does not fabricate catalog price, UoM, attributes, or slug from ProductResponse", async () => {
    vi.spyOn(api, "get").mockResolvedValueOnce({ data: backendProduct });

    const product = await getProduct(backendProduct.productId);

    expect(product).not.toHaveProperty("basePrice");
    expect(product).not.toHaveProperty("uom");
    expect(product).not.toHaveProperty("attributes");
    expect(product).not.toHaveProperty("slug");
    // Docs 01 §5.1 (chốt lại 2026-12-04): không còn người gửi / người duyệt trên sản phẩm
    expect(product).not.toHaveProperty("submittedBy");
    expect(product).not.toHaveProperty("approvedBy");
  });

  it("maps BE PR #71 brand / kind / slug fields; images live on variants, not the product", async () => {
    vi.spyOn(api, "get").mockResolvedValueOnce({ data: { ...backendProduct, slug: "ghe" } });

    const product = await getProduct(backendProduct.productId);

    expect(product).toMatchObject({
      brand: "StockFlow",
      brandId: backendProduct.brandId,
      type: "Customizable",
      slug: "ghe",
      images: [],
    });
  });

  it("maps display statuses to the exact backend enum values", async () => {
    const get = vi.spyOn(api, "get").mockResolvedValueOnce({ data: backendPage() });

    await listProducts({ status: ["Draft", "Unpublished", "Published", "Discontinued"] });
    const params = get.mock.calls[0]?.[1]?.params as URLSearchParams;

    expect(params.getAll("status")).toEqual(["DRAFT", "UNPUBLISHED", "PUBLISHED", "DISCONTINUED"]);
  });

  it("forwards only the selected backend sort expression", async () => {
    const get = vi.spyOn(api, "get").mockResolvedValueOnce({ data: backendPage() });

    await listProducts({ page: 0, size: 15, sort: "name,desc" });

    const params = get.mock.calls[0]?.[1]?.params as URLSearchParams;
    expect(params.get("sort")).toBe("name,desc");
  });

  it("uses distinct query keys for page, filters, and server sort", () => {
    const firstPage = productKeys.list({ page: 0, size: 15, q: "chair", sort: "code,asc" });
    const secondPage = productKeys.list({ page: 1, size: 15, q: "chair", sort: "code,asc" });
    const anotherSort = productKeys.list({ page: 0, size: 15, q: "chair", sort: "name,desc" });

    expect(secondPage).not.toEqual(firstPage);
    expect(anotherSort).not.toEqual(firstPage);
  });

  it("keeps the product version read from the backend (needed by update / discontinue)", async () => {
    vi.spyOn(api, "get").mockResolvedValueOnce({ data: backendProduct });

    expect((await getProduct(backendProduct.productId)).version).toBe(3);
  });

  it("PUT sends the version last read (BE UpdateProductRequest.version is @NotNull)", async () => {
    const put = vi
      .spyOn(api, "put")
      .mockResolvedValueOnce({ data: { ...backendProduct, version: 4 } });

    const saved = await updateProduct({
      id: backendProduct.productId,
      name: "Ghế",
      categoryId: "44444444-4444-4444-8444-444444444444",
      brandId: backendProduct.brandId,
      shortDescription: "",
      description: "",
      taxClass: "STANDARD",
      version: 3,
    });

    expect(put).toHaveBeenCalledWith(
      `/products/${backendProduct.productId}`,
      expect.objectContaining({ version: 3, name: "Ghế" }),
    );
    expect(saved.version).toBe(4);
  });

  it("discontinuation posts { reason, version } and surfaces the warnings", async () => {
    const post = vi.spyOn(api, "post").mockResolvedValueOnce({
      data: {
        ...backendProduct,
        status: "DISCONTINUED",
        version: 4,
        warnings: ["OPEN_PRODUCTION_ORDER_LINES"],
        openReferences: [],
        openReferencesTruncated: false,
      },
    });

    const result = await discontinueProduct({
      id: backendProduct.productId,
      reason: "  Ngừng sản xuất  ",
      version: 3,
    });

    expect(post).toHaveBeenCalledWith(`/products/${backendProduct.productId}/discontinuation`, {
      reason: "Ngừng sản xuất",
      version: 3,
    });
    expect(result.product.status).toBe("Discontinued");
    expect(result.warnings).toEqual(["OPEN_PRODUCTION_ORDER_LINES"]);
  });

  it("refuses to discontinue without a reason or over the BE 500-character limit", async () => {
    const post = vi.spyOn(api, "post");

    await expect(
      discontinueProduct({ id: backendProduct.productId, reason: "  ", version: 3 }),
    ).rejects.toThrow();
    await expect(
      discontinueProduct({ id: backendProduct.productId, reason: "x".repeat(501), version: 3 }),
    ).rejects.toThrow();
    expect(post).not.toHaveBeenCalled();
  });

  it("parses an UNPUBLISHED product with its unpublish reason (docs 01 §5.1, chốt lại 2026-12-04)", async () => {
    vi.spyOn(api, "get").mockResolvedValueOnce({
      data: {
        ...backendPage(),
        items: [
          backendProduct,
          {
            ...backendProduct,
            productId: "p2",
            status: "UNPUBLISHED",
            unpublishedAt: "2026-12-04T00:00:00Z",
            unpublishReason: "Đổi mẫu",
          },
        ],
      },
    });

    const page = await listProducts({});

    expect(page.items.map((p) => p.status)).toEqual(["Draft", "Unpublished"]);
    expect(page.items[1]?.unpublishReason).toBe("Đổi mẫu");
  });

  it("an unknown future status falls back to UNKNOWN and does not throw", async () => {
    vi.spyOn(api, "get").mockResolvedValueOnce({
      data: {
        ...backendPage(),
        items: [{ ...backendProduct, status: "SOME_FUTURE_STATUS" }, backendProduct],
      },
    });

    const page = await listProducts({});

    expect(page.items.map((p) => p.status)).toEqual(["UNKNOWN", "Draft"]);
  });

  it("publication returns variantsLeftUnpublished; unpublication posts { reason }", async () => {
    const post = vi
      .spyOn(api, "post")
      .mockResolvedValueOnce({ data: { variantsLeftUnpublished: ["v-1"] } })
      .mockResolvedValueOnce({ data: null });

    await expect(publishProduct(backendProduct.productId)).resolves.toEqual({
      variantsLeftUnpublished: ["v-1"],
    });
    await expect(
      unpublishProduct({ id: backendProduct.productId, reason: "Đổi mẫu" }),
    ).resolves.toBeUndefined();

    expect(post).toHaveBeenNthCalledWith(1, `/products/${backendProduct.productId}/publication`);
    expect(post).toHaveBeenNthCalledWith(2, `/products/${backendProduct.productId}/unpublication`, {
      reason: "Đổi mẫu",
    });
  });

  it("a first publication with no body answers an empty list", async () => {
    vi.spyOn(api, "post").mockResolvedValueOnce({ data: null });
    await expect(publishProduct(backendProduct.productId)).resolves.toEqual({
      variantsLeftUnpublished: [],
    });
  });
});

// Danh mục / thương hiệu bị ngưng ở màn phân loại vẫn gắn với sản phẩm cũ: trang chi tiết, cột danh mục
// của danh sách và form sửa phải tra được tên — tải cả bản ghi đã ngưng (ô chọn tự lọc khi mời chọn).
describe("lookup danh mục / thương hiệu gồm cả bản đã ngưng", () => {
  const page = (items: unknown[]) => ({
    items,
    page: 0,
    size: 200,
    totalElements: items.length,
    totalPages: 1,
    hasNext: false,
    hasPrevious: false,
  });
  it("không lọc active và giữ cờ active của danh mục", async () => {
    const get = vi.spyOn(api, "get").mockResolvedValue({
      data: page([
        {
          categoryId: "cat-old",
          parentId: null,
          code: "OLD",
          name: "Danh mục cũ",
          slug: "old",
          path: "/OLD",
          depth: 0,
          sortOrder: 0,
          active: false,
        },
      ]),
    });
    const { items } = await listCategories();
    expect(items).toEqual([expect.objectContaining({ categoryId: "cat-old", active: false })]);
    expect(get.mock.calls[0]?.[1]).not.toMatchObject({ params: { active: true } });
  });
  it("thương hiệu đã ngưng vẫn có trong danh sách tra tên", async () => {
    const get = vi.spyOn(api, "get").mockResolvedValue({
      data: page([{ brandId: "b-old", code: "OLD", name: "Hiệu cũ", slug: "old", active: false }]),
    });
    expect(await listBrands()).toEqual([expect.objectContaining({ brandId: "b-old" })]);
    expect(get.mock.calls[0]?.[1]).not.toMatchObject({ params: { active: true } });
  });
});
