"use client";

import {
  PRINT_HISTORY_LABELS as H,
  PRINT_LAYOUT_LABELS,
  PRINT_LAYOUTS,
  PRINT_LIST_LABELS as P,
  PRINT_RULE_TIER_LABELS,
  PRINT_RULE_TIERS,
} from "@/constants";

import {
  columnSummaryItem,
  columnToolbarProps,
  type ColumnVisibility,
} from "@/hooks/use-column-visibility";

import {
  ListFilterColumn,
  ListToolbar,
  type ListSummaryItem,
} from "@/components/shared/ListToolbar";

import type { useHistoryFilters } from "./useHistoryFilters";

type Option = { value: string; label: string };
type Choice = "tier" | "method" | "type" | "layout";
const label = (options: readonly Option[], value: string | null) =>
  value === null ? P.all : (options.find((option) => option.value === value)?.label ?? value);

export const TIER_OPTIONS = PRINT_RULE_TIERS.map((value) => ({
  value,
  label: PRINT_RULE_TIER_LABELS[value] ?? value,
}));
const LAYOUT_OPTIONS = PRINT_LAYOUTS.map((value) => ({
  value,
  label: PRINT_LAYOUT_LABELS[value] ?? value,
}));

/**
 * Thanh cấu hình lịch sử quy tắc in theo mẫu trang Sản phẩm: nút "Bộ lọc" (cấp, cách in, loại, kiểu in — đều là tham số
 * BE, lọc trên toàn bộ lịch sử), "Ẩn hiện cột", viên của lọc đang bật, "Đặt lại". Lọc theo một quy cách chỉ mở bằng link
 * "Lịch sử thay đổi" của trang tra quy cách (`?variant=`): viên "Quy cách" chỉ hiện khi đang lọc, có X để bỏ. Không có ô
 * tìm chữ: BE chưa có tham số tìm, tìm trong trang đang xem sẽ bỏ sót các trang sau.
 */
export function HistoryToolbar<C extends string>({
  filters,
  methods,
  types,
  variant,
  material,
  columns,
  columnLabels,
  allColumns,
}: {
  filters: ReturnType<typeof useHistoryFilters>;
  methods: readonly Option[];
  types: readonly Option[];
  /** Quy cách đang lọc (id trên URL) và SKU của nó, null khi không lọc. */
  variant: { id: string; sku: string } | null;
  /** Chất liệu in đang lọc (link từ trang chất liệu): mã kèm hình dạng, null khi không lọc. */
  material: { id: string; title: string } | null;
  columns: ColumnVisibility<C>;
  columnLabels: Record<C, string>;
  allColumns: readonly C[];
}) {
  const { state, set } = filters;
  const toggle = (key: Choice, value: string) => set(key, state[key] === value ? null : value);
  const choice = (key: Choice, title: string, options: readonly Option[]) => (
    <ListFilterColumn
      title={title}
      searchPlaceholder={P.filterSearch}
      emptyText={P.filterEmpty}
      options={options}
      isChecked={(value) => state[key] === value}
      onSelect={(value) => toggle(key, value)}
    />
  );
  const chip = (
    key: Choice | "variant" | "material",
    title: string,
    value: string,
  ): ListSummaryItem => ({
    label: title,
    value,
    active: Boolean(state[key]),
    onClear: () => set(key, null),
  });
  return (
    <ListToolbar
      filterPanel={
        <>
          {choice("tier", H.colTier, TIER_OPTIONS)}
          {choice("method", H.filterMethod, methods)}
          {choice("type", H.filterType, types)}
          {choice("layout", H.filterLayout, LAYOUT_OPTIONS)}
        </>
      }
      hasPanelFilter={filters.hasFilters}
      onClearPanelFilters={filters.reset}
      {...columnToolbarProps(columns, columnLabels, allColumns)}
      summaryItems={[
        chip("tier", H.colTier, label(TIER_OPTIONS, state.tier)),
        chip("method", H.filterMethod, label(methods, state.method)),
        chip("type", H.filterType, label(types, state.type)),
        chip("layout", H.filterLayout, label(LAYOUT_OPTIONS, state.layout)),
        ...(variant ? [chip("variant", H.filterVariant, variant.sku)] : []),
        ...(material ? [chip("material", H.filterMaterial, material.title)] : []),
        columnSummaryItem(columns),
      ]}
      onResetAll={() => {
        filters.reset();
        columns.reset();
      }}
      resetDisabled={!filters.hasFilters && !columns.hasColumnConfig}
      controlsIn="summary"
    />
  );
}
