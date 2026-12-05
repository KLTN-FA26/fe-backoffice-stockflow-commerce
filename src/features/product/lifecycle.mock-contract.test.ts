/**
 * Contract test: mock adapter nói đúng hợp đồng BE cho xuất bản / ngừng xuất bản / ngừng kinh doanh / xoá nháp /
 * chứng từ còn mở / lịch sử (docs 01 §5.1, chốt lại 2026-12-04, vòng đời mới), để các hàm `api.ts` /
 * `lifecycle-api.ts` (parse zod) chạy y hệt trên mock và BE thật.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";
import { activateMockAdapter } from "@/lib/api/mock-adapter";
import { resetProductHistoryMock } from "@/lib/api/mock-product-history";
import { resetProductMockStore } from "@/lib/api/mock-product-store";
import { resetVariantMockStore } from "@/lib/api/mock-routes-variants";

import {
  createProduct,
  discontinueProduct,
  getProduct,
  listBrands,
  listCategories,
  listProducts,
  publishProduct,
  unpublishProduct,
  updateProduct,
} from "./api";
import { deleteProduct, getOpenReferences, listProductVersions } from "./lifecycle-api";
import { listVariants, transitionVariant } from "./variant-api";

vi.setConfig({ testTimeout: 60_000 });

beforeAll(() => {
  // Ghim độ trễ + lỗi 500 ngẫu nhiên 5% của adapter để test ổn định.
  vi.spyOn(Math, "random").mockReturnValue(0.05);
  vi.spyOn(console, "info").mockImplementation(() => {});
  resetProductMockStore();
  resetProductHistoryMock();
  resetVariantMockStore();
  activateMockAdapter();
});

afterAll(() => vi.restoreAllMocks());

async function apiError(p: Promise<unknown>) {
  const e = await p.then(
    () => null,
    (err: unknown) => err,
  );
  expect(e).toBeInstanceOf(ApiError);
  return e as ApiError;
}

let counter = 0;
async function draft() {
  const [category] = (await listCategories()).items;
  const [brand] = await listBrands();
  counter += 1;
  return createProduct({
    code: `LIFE-${Date.now()}-${counter}`,
    name: "Sản phẩm vòng đời",
    categoryId: category?.categoryId ?? "",
    brandId: brand?.brandId ?? "",
    description: "",
    taxClass: "STANDARD",
  });
}

async function published() {
  const created = await draft();
  await publishProduct(created.productId);
  return getProduct(created.productId);
}

describe("xuất bản / ngừng xuất bản / xuất bản lại", () => {
  it("Nháp → Đã xuất bản (ghi publishedAt); ngừng xuất bản lưu lý do + thời điểm; xuất bản lại xoá lý do", async () => {
    const created = await draft();
    expect(await publishProduct(created.productId)).toEqual({ variantsLeftUnpublished: [] });
    const product = await getProduct(created.productId);
    expect(product.status).toBe("Published");
    expect(product.publishedAt).toBeTruthy();

    await unpublishProduct({ id: product.productId, reason: "Đổi bao bì" });
    const off = await getProduct(product.productId);
    expect(off.status).toBe("Unpublished");
    expect(off.unpublishReason).toBe("Đổi bao bì");
    expect(off.unpublishedAt).toBeTruthy();

    await publishProduct(product.productId);
    const back = await getProduct(product.productId);
    expect(back.status).toBe("Published");
    expect(back.unpublishReason).toBeUndefined();
  });

  it("quy cách chỉ xuất bản khi sản phẩm đã xuất bản; xuất bản sản phẩm không tự xuất bản quy cách", async () => {
    const created = await draft();
    const [variant] = await listVariants(created.productId);
    if (!variant) throw new Error("thiếu quy cách mặc định");
    const ids = { productId: created.productId, variantId: variant.variantId };
    // Docs 01 §5.2: quy cách chỉ xuất bản khi sản phẩm PUBLISHED
    expect((await apiError(transitionVariant({ ...ids, action: "publish" }))).code).toBe(
      "PRODUCT_NOT_PUBLISHED",
    );
    await publishProduct(created.productId);
    expect((await listVariants(created.productId))[0]?.status).toBe("DRAFT");
  });

  it("ngừng xuất bản sản phẩm kéo quy cách đang xuất bản theo (do sản phẩm); xuất bản lại đưa chúng về", async () => {
    let found: { productId: string; variantId: string } | null = null;
    for (const product of (await listProducts({ size: 50 })).items) {
      if (product.status !== "Published") continue;
      const live = (await listVariants(product.productId)).find((v) => v.status === "PUBLISHED");
      if (live) {
        found = { productId: product.productId, variantId: live.variantId };
        break;
      }
    }
    expect(found).not.toBeNull();
    if (!found) return;
    const variantOf = async () =>
      (await listVariants(found.productId)).find((v) => v.variantId === found.variantId);

    await unpublishProduct({ id: found.productId, reason: "Đổi bao bì" });
    expect(await variantOf()).toMatchObject({ status: "UNPUBLISHED", unpublishedCause: "PRODUCT" });
    const republished = await publishProduct(found.productId);
    expect(await variantOf()).toMatchObject({ status: "PUBLISHED" });
    expect(republished.variantsLeftUnpublished).not.toContain(found.variantId);
  });

  it("ngừng xuất bản: lý do bắt buộc; chỉ từ Đã xuất bản (409 INVALID_PRODUCT_STATUS_TRANSITION)", async () => {
    const fresh = await draft();
    expect((await apiError(unpublishProduct({ id: fresh.productId, reason: "x" }))).code).toBe(
      "INVALID_PRODUCT_STATUS_TRANSITION",
    );
    const product = await published();
    // FE chặn ở schema; mock (như BE `Product.requireReason`) cũng từ chối lý do trắng / quá 500 ký tự
    await expect(unpublishProduct({ id: product.productId, reason: "   " })).rejects.toThrow();
    for (const reason of ["   ", "x".repeat(501)])
      expect(
        (await apiError(api.post(`/products/${product.productId}/unpublication`, { reason })))
          .status,
      ).toBe(400);
  });

  it("sản phẩm ngừng xuất bản vẫn ngừng kinh doanh được (BE: UNPUBLISHED → DISCONTINUED)", async () => {
    const product = await published();
    await unpublishProduct({ id: product.productId, reason: "Tạm dừng" });
    const off = await getProduct(product.productId);
    const result = await discontinueProduct({
      id: product.productId,
      reason: "Ngừng hẳn",
      version: off.version,
    });
    expect(result.product.status).toBe("Discontinued");
    expect(result.product.discontinueReason).toBe("Ngừng hẳn");
    // Ngừng kinh doanh là trạng thái cuối: không xuất bản lại được
    expect((await apiError(publishProduct(product.productId))).code).toBe(
      "INVALID_PRODUCT_STATUS_TRANSITION",
    );
  });
});

describe("xoá bản nháp", () => {
  it("xoá Draft với version đúng → biến mất khỏi danh sách, GET 404", async () => {
    const product = await draft();
    await expect(
      deleteProduct({ id: product.productId, version: product.version }),
    ).resolves.toBeUndefined();
    const page = await listProducts({ q: product.productId });
    expect(page.items.some((p) => p.productId === product.productId)).toBe(false);
    expect((await apiError(getProduct(product.productId))).status).toBe(404);
    // Xoá cả biến thể mặc định đã tạo cùng sản phẩm.
    expect(await listVariants(product.productId)).toEqual([]);
  });

  it("version cũ → 409 OPTIMISTIC_LOCK; sản phẩm đã xuất bản → 409 PRODUCT_NOT_DELETABLE (BR-02)", async () => {
    const product = await draft();
    expect(
      (await apiError(deleteProduct({ id: product.productId, version: product.version + 5 }))).code,
    ).toBe("OPTIMISTIC_LOCK");
    await publishProduct(product.productId);
    const current = await getProduct(product.productId);
    expect(
      (await apiError(deleteProduct({ id: product.productId, version: current.version }))).code,
    ).toBe("PRODUCT_NOT_DELETABLE");
  });
});

describe("chứng từ còn mở + cảnh báo khi ngừng kinh doanh", () => {
  async function productWithOpenReferences() {
    for (const product of (await listProducts({ size: 50 })).items) {
      const open = await getOpenReferences(product.productId);
      if (open.references.length > 0) return { product, open };
    }
    return null;
  }

  it("dữ liệu mẫu có sản phẩm còn đơn mua / đơn bán mở; mỗi chứng từ có đủ trường", async () => {
    const found = await productWithOpenReferences();
    expect(found).not.toBeNull();
    for (const reference of found?.open.references ?? []) {
      expect(["PRODUCTION_ORDER_LINE", "SALES_ORDER_LINE"]).toContain(reference.kind);
      expect(reference.documentNumber).toBeTruthy();
      expect(reference.sku).toBeTruthy();
    }
    expect((found?.open.references.length ?? 0) <= 20).toBe(true);
  });

  it("ngừng kinh doanh trả cảnh báo + chứng từ (không từ chối) và mọi biến thể thành OBSOLETE", async () => {
    const found = await productWithOpenReferences();
    expect(found).not.toBeNull();
    if (!found) return;
    const { product, open } = found;
    // Sản phẩm seed phải ở trạng thái ngừng kinh doanh được (mọi trạng thái trừ Ngừng kinh doanh).
    const current = await getProduct(product.productId);
    expect(current.status).not.toBe("Discontinued");
    const result = await discontinueProduct({
      id: product.productId,
      reason: "Ngừng để thử cảnh báo",
      version: current.version,
    });
    expect(result.product.status).toBe("Discontinued");
    const kinds = new Set(open.references.map((r) => r.kind));
    expect(result.warnings.includes("OPEN_PRODUCTION_ORDER_LINES")).toBe(
      kinds.has("PRODUCTION_ORDER_LINE"),
    );
    expect(result.warnings.includes("UNSHIPPED_ORDER_LINES")).toBe(kinds.has("SALES_ORDER_LINE"));
    expect(result.openReferences.length).toBe(open.references.length);
    expect((await listVariants(product.productId)).every((v) => v.status === "OBSOLETE")).toBe(
      true,
    );
  });

  it("không còn chứng từ mở → danh sách rỗng, không có cảnh báo", async () => {
    const product = await published();
    expect(await getOpenReferences(product.productId)).toEqual({
      references: [],
      truncated: false,
    });
    const result = await discontinueProduct({
      id: product.productId,
      reason: "Hết mẫu",
      version: product.version,
    });
    expect(result.warnings).toEqual([]);
    expect(result.openReferences).toEqual([]);
    expect(result.openReferencesTruncated).toBe(false);
  });
});

describe("lịch sử thay đổi", () => {
  it("ghi mới nhất trước, kèm lý do; phân trang theo page/size", async () => {
    const product = await published();
    await unpublishProduct({ id: product.productId, reason: "Lý do ngừng xuất bản" });

    const first = await listProductVersions(product.productId, { page: 0, size: 2 });
    expect(first.items.map((e) => e.changeType)).toEqual(["UNPUBLISHED", "PUBLISHED"]);
    expect(first.items[0]).toMatchObject({
      action: "TRANSITION",
      subjectType: "PRODUCT",
      fromStatus: "PUBLISHED",
      toStatus: "UNPUBLISHED",
      reason: "Lý do ngừng xuất bản",
      outcome: "SUCCESS",
    });
    expect(first.totalElements).toBe(3);
    expect(first.totalPages).toBe(2);
    expect(first.hasNext).toBe(true);
    expect(first.hasPrevious).toBe(false);

    const second = await listProductVersions(product.productId, { page: 1, size: 2 });
    expect(second.items.map((e) => e.changeType)).toEqual(["CREATED"]);
    expect(second.hasNext).toBe(false);
    expect(second.hasPrevious).toBe(true);
  });

  it("sửa thông tin ghi tên các trường đã đổi; sửa không đổi gì thì không ghi dòng mới", async () => {
    const product = await draft();
    const body = {
      name: "Tên mới",
      categoryId: product.categoryId ?? "",
      brandId: product.brandId ?? "",
      description: "",
      taxClass: "STANDARD" as const,
      kind: "STANDARD" as const,
    };
    const saved = await updateProduct({ id: product.productId, ...body, version: product.version });
    const history = await listProductVersions(product.productId);
    expect(history.items.map((e) => [e.changeType, e.changedFields])).toEqual([
      ["UPDATED", ["name"]],
      ["CREATED", []],
    ]);
    await updateProduct({ id: product.productId, ...body, version: saved.version });
    expect((await listProductVersions(product.productId)).totalElements).toBe(2);
  });

  it("sản phẩm không tồn tại → 404 PRODUCT_NOT_FOUND", async () => {
    expect((await apiError(listProductVersions("không-có"))).code).toBe("PRODUCT_NOT_FOUND");
    expect((await apiError(getOpenReferences("không-có"))).code).toBe("PRODUCT_NOT_FOUND");
  });
});

describe("thứ tự danh sách sản phẩm (như BE: mặc định mới cập nhật trước)", () => {
  const touched = (p: Awaited<ReturnType<typeof listProducts>>["items"][number]) =>
    [p.createdAt, p.publishedAt, p.unpublishedAt, p.discontinuedAt].reduce<string>(
      (latest, value) => (value && value > latest ? value : latest),
      "",
    );

  it("không gửi sort → mới cập nhật trước; có sort → theo cột đã chọn", async () => {
    const byDefault = (await listProducts({ size: 50 })).items;
    expect(byDefault.length).toBeGreaterThan(1);
    const stamps = byDefault.map(touched);
    expect(stamps).toEqual([...stamps].sort().reverse());

    const byCode = (await listProducts({ size: 50, sort: "code,asc" })).items.map(
      (p) => p.productId,
    );
    expect(byCode).toEqual([...byCode].sort((a, b) => a.localeCompare(b)));
  });
});
