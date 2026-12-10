/**
 * Contract test: mock adapter nói đúng hợp đồng BE `ProductTaxonomyController` để `taxonomy-api.ts`
 * chạy y hệt trên mock và BE thật (PageResponse, mã in hoa, 409 trùng mã / slug, PUT thay toàn bộ,
 * mã bất biến). Danh mục đã bỏ (docs open-questions A12).
 */
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "@/lib/api/error";
import { activateMockAdapter } from "@/lib/api/mock-adapter";
import { resetTaxonomyMockStore } from "@/lib/api/mock-routes-taxonomy-store";

import { createProduct, listBrands } from "./api";
import { createBrand, listBrandPage, updateBrand } from "./taxonomy-api";

import type { BrandFormValues } from "./taxonomy-input-schemas";

// Mỗi request mock có độ trễ giả lập
vi.setConfig({ testTimeout: 60_000 });

beforeEach(() => {
  // Mock adapter có 5% lỗi ngẫu nhiên (random < 0.05) — cố định để test ổn định, độ trễ ngắn nhất
  vi.spyOn(Math, "random").mockReturnValue(0.05);
  vi.spyOn(console, "info").mockImplementation(() => {});
  resetTaxonomyMockStore();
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

const brand = (patch: Partial<BrandFormValues> = {}): BrandFormValues => ({
  code: "hanes",
  name: "Hanes",
  logoUrl: "",
  active: true,
  ...patch,
});

describe("thương hiệu", () => {
  it("danh sách là PageResponse, lọc q / active, sắp theo name mặc định", async () => {
    const page = await listBrandPage({ page: 0, size: 20 });
    expect(page.items.map((b) => b.name)).toEqual(["Gildan", "StockFlow Basics"]);
    expect(page).toMatchObject({ page: 0, totalElements: 2, hasNext: false });
    expect((await listBrandPage({ q: "gil" })).items).toHaveLength(1);
    expect((await listBrandPage({ sort: "code,desc" })).items[0]?.code).toBe("SFB");
  });

  it("size > 200 hoặc sort ngoài whitelist → 400 UNSUPPORTED_PARAMETER", async () => {
    expect((await apiError(listBrandPage({ size: 201 }))).code).toBe("UNSUPPORTED_PARAMETER");
    expect((await apiError(listBrandPage({ sort: "slug,asc" }))).code).toBe(
      "UNSUPPORTED_PARAMETER",
    );
  });

  it("tạo: mã in hoa, slug từ mã; trùng mã hoặc trùng slug → 409", async () => {
    const created = await createBrand(brand({ code: " hanes_us " }));
    expect(created).toMatchObject({ code: "HANES_US", slug: "hanes-us", active: true });
    expect(created).not.toHaveProperty("logoUrl");
    expect((await apiError(createBrand(brand({ code: "HANES_US" })))).code).toBe(
      "BRAND_CODE_ALREADY_EXISTS",
    );
    // `A_B` và `A-B` cùng slug `a-b`
    expect((await apiError(createBrand(brand({ code: "hanes-us" })))).code).toBe(
      "BRAND_CODE_ALREADY_EXISTS",
    );
  });

  // Ngưng dùng: lookup của form SP vẫn có (cờ active=false) để tra tên SP cũ — ô chọn tự ẩn nó
  // (ProductMasterSelects, test ở ProductCreate.edit.test).
  it("sửa thay toàn bộ: bỏ logo = xoá, ngưng dùng thì lookup đánh dấu active=false", async () => {
    const created = await createBrand(brand({ logoUrl: "https://cdn.example/hanes.png" }));
    expect(created.logoUrl).toBe("https://cdn.example/hanes.png");
    const updated = await updateBrand({
      brandId: created.brandId,
      values: brand({ code: "IGNORED", name: "Hanes VN", logoUrl: "", active: false }),
    });
    expect(updated).toMatchObject({ code: "HANES", name: "Hanes VN", active: false });
    expect(updated).not.toHaveProperty("logoUrl");
    expect((await listBrands()).find((b) => b.brandId === created.brandId)).toMatchObject({
      active: false,
    });
  });

  it("sửa thương hiệu không tồn tại → 404 BRAND_NOT_FOUND", async () => {
    expect((await apiError(updateBrand({ brandId: "nope", values: brand() }))).code).toBe(
      "BRAND_NOT_FOUND",
    );
  });
});

describe("liên kết với sản phẩm", () => {
  it("tạo SP với thương hiệu vừa thêm trên màn quản lý", async () => {
    const newBrand = await createBrand(brand());
    const product = await createProduct({
      code: `TAXO-${Date.now()}`,
      name: "Ly giấy",
      brandId: newBrand.brandId,
      description: "",
      taxClass: "STANDARD",
    });
    expect(product).toMatchObject({ brandId: newBrand.brandId, brand: "Hanes" });
  });
});
