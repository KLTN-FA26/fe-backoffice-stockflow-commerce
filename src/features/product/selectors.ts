import { PRODUCT_STATUS, UI_LABELS } from "@/constants";
import { formatVND } from "@/lib/format";

import type { Category, Product } from "./types";

export { formatVND as formatVnd };

export function categoryName(categoryId: string | null, categories: readonly Category[]): string {
  if (categoryId === null) return "Chưa chọn danh mục";
  return categories.find((category) => category.categoryId === categoryId)?.name.vi ?? "—";
}

const NAMES = UI_LABELS.product.names;

/**
 * Danh mục của một sản phẩm đã lưu: tên BE trả kèm (`ProductResponse.categoryName`, issue #286) — không
 * tải cả danh sách danh mục chỉ để tra tên. BE bỏ trường null → thiếu thì "—".
 */
export function productCategoryLabel(
  product: Pick<Product, "categoryId" | "categoryName">,
): string {
  if (product.categoryId === null) return NAMES.noCategory;
  return product.categoryName || NAMES.missing;
}

const TAX_CLASS_LABELS: Readonly<Record<string, string>> = UI_LABELS.product.taxClass;

/** `standard` / `STANDARD` (BE `TaxClass`) → "Tiêu chuẩn"; giá trị lạ hiện nguyên văn để không mất dữ liệu. */
export function taxClassLabel(taxClass: string): string {
  return TAX_CLASS_LABELS[taxClass.toUpperCase()] ?? taxClass;
}

/** Dòng "cần chú ý" trong danh sách sản phẩm (`data-flagged` cho test — data-table-mode-a). */
export function shouldFlagProductRow(product: Product): boolean {
  return (
    // Ngừng xuất bản đang treo — cần xuất bản lại hoặc ngừng kinh doanh (docs 01 §5.1, chốt lại 2026-12-04)
    product.status === PRODUCT_STATUS.UNPUBLISHED || product.status === PRODUCT_STATUS.DISCONTINUED
  );
}
