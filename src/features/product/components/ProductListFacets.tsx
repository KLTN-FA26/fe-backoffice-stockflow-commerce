"use client";

import { ListFilterColumn } from "@/components/shared/ListToolbar";

const ALL = "all";

/**
 * Lọc danh sách sản phẩm theo thương hiệu — BE `GET /products?brandId=` (UUID, lọc đúng một giá trị). Giá trị
 * sống trên URL (nuqs, ở `ProductList`); đổi lọc đưa về trang 1. Một cột của bảng "Bộ lọc" trên toolbar
 * (`ListToolbar.filterPanel`), cùng dáng với cột trạng thái. Chọn một giá trị: tick giá trị đang chọn lần nữa,
 * hoặc tick "Tất cả", là bỏ lọc. Danh mục đã bỏ (docs open-questions A12).
 */
export function ProductListFacets({
  brands,
  brandId,
  onBrandChange,
}: {
  brands: readonly { brandId: string; name: string }[];
  brandId: string | null;
  onBrandChange: (brandId: string | null) => void;
}) {
  return (
    <FacetColumn
      title="Thương hiệu"
      searchPlaceholder="Tìm thương hiệu..."
      emptyText="Không có thương hiệu phù hợp."
      value={brandId}
      onChange={onBrandChange}
      options={brands.map((b) => ({ value: b.brandId, label: b.name }))}
    />
  );
}

function FacetColumn({
  value,
  onChange,
  options,
  ...column
}: {
  title: string;
  searchPlaceholder: string;
  emptyText: string;
  value: string | null;
  onChange: (value: string | null) => void;
  options: { value: string; label: string }[];
}) {
  const current = value ?? ALL;
  return (
    <ListFilterColumn
      {...column}
      options={[{ value: ALL, label: "Tất cả" }, ...options]}
      isChecked={(option) => option === current}
      onSelect={(option) => onChange(option === ALL || option === current ? null : option)}
    />
  );
}
