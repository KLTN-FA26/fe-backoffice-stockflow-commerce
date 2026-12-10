import { PRODUCT_STATUS, UI_LABELS } from "@/constants";
import { formatVND } from "@/lib/format";

import type { Product } from "./types";

export { formatVND as formatVnd };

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
