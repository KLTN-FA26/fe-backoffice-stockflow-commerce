import { describe, expect, it } from "vitest";

import {
  categoryName,
  productCategoryLabel,
  shouldFlagProductRow,
  taxClassLabel,
} from "./selectors";

import type { Category, Product } from "./types";

const categories: Category[] = [
  {
    categoryId: "c-1",
    name: { vi: "Ly giấy", en: "Paper cups" },
    parentId: null,
    level: 1,
    slug: "ly",
  },
];

describe("Product Master presentation", () => {
  it("names the category, or says none is chosen — never a raw id", () => {
    expect(categoryName("c-1", categories)).toBe("Ly giấy");
    expect(categoryName(null, categories)).toBe("Chưa chọn danh mục");
    expect(categoryName("c-404", categories)).toBe("—");
  });

  it("issue #286: category name comes from the product DTO (`categoryName`), no list lookup", () => {
    expect(productCategoryLabel({ categoryId: "c-1", categoryName: "Ly giấy" })).toBe("Ly giấy");
    expect(productCategoryLabel({ categoryId: null })).toBe("Chưa chọn danh mục");
    // BE bỏ trường null (NON_NULL) → không hiện UUID thô
    expect(productCategoryLabel({ categoryId: "c-1" })).toBe("—");
  });

  it("flags products needing attention: unpublished or discontinued (docs 01 §5.1, chốt lại 2026-12-04)", () => {
    const product = (status: Product["status"]) => ({ status }) as Product;
    // Ngừng xuất bản đang treo — cần xuất bản lại hoặc ngừng hẳn
    expect(shouldFlagProductRow(product("Unpublished"))).toBe(true);
    expect(shouldFlagProductRow(product("Discontinued"))).toBe(true);
    expect(shouldFlagProductRow(product("Draft"))).toBe(false);
    expect(shouldFlagProductRow(product("Published"))).toBe(false);
  });

  it("labels the tax class in Vietnamese (BE TaxClass), unknown values shown as-is", () => {
    expect(taxClassLabel("standard")).toBe("Tiêu chuẩn");
    expect(taxClassLabel("REDUCED")).toBe("Giảm thuế");
    expect(taxClassLabel("exempt")).toBe("Miễn thuế");
    expect(taxClassLabel("LUXURY")).toBe("LUXURY");
  });
});
