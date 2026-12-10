"use client";

import { textIncludes } from "@/lib/text-match";

import {
  ColumnFilterButton,
  HeaderMultiOptionFilter,
} from "@/components/shared/ColumnHeaderFilter";

import type { ReactNode } from "react";
import type { HeaderFilterOption } from "@/components/shared/ColumnHeaderFilter";

/** Sản phẩm khớp ô lọc cột Mã SP / Tên (rỗng = không lọc cột đó). */
export function matchesColumnSearch(
  product: { name: string },
  code: string,
  filters: { code: string; name: string },
): boolean {
  return textIncludes(code, filters.code) && textIncludes(product.name, filters.name);
}

/**
 * Nút lọc trên header bảng sản phẩm — mỗi nút ghi vào đúng tham số BE `GET /products` mà toolbar đang
 * dùng (URL state), nên header và toolbar luôn khớp nhau:
 * - Mã SP / Tên sản phẩm → khoá URL riêng (`productCode` / `productName`), tách khỏi ô tìm chính. BE
 *   chỉ có một `q` (mã HOẶC tên) nên trang gửi chữ đó để thu hẹp rồi lọc đúng cột bằng
 *   `matchesColumnSearch`.
 * - Trạng thái → `status` (chọn nhiều, như bộ lọc trạng thái của toolbar).
 */
export function productHeaderFilters({
  code,
  onCodeChange,
  name,
  onNameChange,
  statuses,
  statusOptions,
  onToggleStatus,
  onClearStatuses,
}: {
  code: string;
  onCodeChange: (value: string) => void;
  name: string;
  onNameChange: (value: string) => void;
  statuses: readonly string[];
  statusOptions: readonly HeaderFilterOption[];
  onToggleStatus: (value: string) => void;
  onClearStatuses: () => void;
}): Partial<Record<string, ReactNode>> {
  return {
    productId: (
      <ColumnFilterButton
        label="mã SP"
        value={code}
        placeholder="Tìm theo mã SP…"
        onChange={onCodeChange}
      />
    ),
    name: (
      <ColumnFilterButton
        label="tên sản phẩm"
        value={name}
        placeholder="Tìm theo tên sản phẩm…"
        onChange={onNameChange}
      />
    ),
    status: (
      <HeaderMultiOptionFilter
        label="trạng thái"
        values={statuses}
        options={statusOptions}
        onToggle={onToggleStatus}
        onClear={onClearStatuses}
        searchPlaceholder="Tìm trạng thái…"
        emptyLabel="Không có trạng thái"
      />
    ),
  };
}
