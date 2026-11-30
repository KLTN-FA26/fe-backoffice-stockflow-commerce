"use client";

import { PRODUCTION_LABELS, PRODUCTION_ORDER_STATUS_LABELS } from "@/constants";
import { columnSummaryItem, columnToolbarProps } from "@/hooks/use-column-visibility";

import { filterLabelOnRows } from "@/features/production-order/selectors";

import { ListFilterColumn, ListToolbar } from "@/components/shared/ListToolbar";

import { PRODUCTION_ORDER_COLUMN_KEYS, PRODUCTION_ORDER_COLUMN_LABELS } from "./columns";
import { PRODUCTION_ORDER_STATUS_OPTIONS } from "./header-filters";

import type { ProductionOrderStatus } from "@/constants";
import type { ColumnVisibility } from "@/hooks/use-column-visibility";
import type { ProductionOrderColumn } from "./columns";
import type { ProductionOrderListState } from "./useProductionOrderListState";

const L = PRODUCTION_LABELS.order;
const S = PRODUCTION_LABELS.schedule;

interface Option {
  value: string;
  label: string;
}

/** Nhãn chip: danh mục → tên trên dòng đã tải (#286) → nhãn trung tính; không mảnh UUID. */
const labelOf = (options: Option[], value: string | null, onRows: () => string | null) =>
  value ? (options.find((o) => o.value === value)?.label ?? onRows() ?? L.pickedFilter) : L.all;

/**
 * Thanh tìm + cấu hình kiểu Vercel (backoffice-erp-ui A2–A4): hàng tìm chỉ có ô tìm trong trang; nút "Bộ lọc" (cột Đơn
 * vị, Kho nhận, Trạng thái — BE nhận MỘT giá trị mỗi tham số, bấm lại để bỏ) và "Ẩn hiện cột" ở đầu thanh cấu hình.
 * Không có nút lập: lập ở tab "Cần lập đơn sản xuất" (BR-05).
 */
export function ProductionOrderToolbar({
  s,
  producerOptions,
  warehouseOptions,
  columns,
  columnKeys = PRODUCTION_ORDER_COLUMN_KEYS,
}: {
  s: ProductionOrderListState;
  producerOptions: Option[];
  warehouseOptions: Option[];
  columns: ColumnVisibility<ProductionOrderColumn>;
  /** Cột người xem có thể có (không có `production-dispatch:READ` → không có cột đơn vị, §C-G G-2). */
  columnKeys?: readonly ProductionOrderColumn[];
}) {
  const panelColumn = (
    title: string,
    options: Option[],
    value: string | null,
    set: (v: string | null) => void,
  ) =>
    options.length > 0 && (
      <ListFilterColumn
        title={title}
        searchPlaceholder={S.optionSearch}
        emptyText={S.optionEmpty}
        options={options}
        isChecked={(option) => option === value}
        onSelect={(option) => set(option === value ? null : option)}
      />
    );
  return (
    <ListToolbar<ProductionOrderStatus, never, ProductionOrderColumn>
      {...columnToolbarProps(columns, PRODUCTION_ORDER_COLUMN_LABELS, columnKeys)}
      controlsIn="summary"
      statusInHeader
      search={s.q}
      onSearchChange={s.setQ}
      searchPlaceholder={L.searchPlaceholder}
      statusOptions={PRODUCTION_ORDER_STATUS_OPTIONS}
      selectedStatuses={s.status ? [s.status] : []}
      onToggleStatus={(value) => s.setStatus(s.status === value ? null : value)}
      onClearStatuses={() => s.setStatus(null)}
      hasStatusFilter={s.status !== null}
      filterPanel={
        <>
          {panelColumn(L.producerFilter, producerOptions, s.producerId, s.setProducerId)}
          {panelColumn(L.warehouseFilter, warehouseOptions, s.warehouseId, s.setWarehouseId)}
        </>
      }
      hasPanelFilter={s.producerId !== null || s.warehouseId !== null}
      onClearPanelFilters={() => {
        s.setProducerId(null);
        s.setWarehouseId(null);
      }}
      summaryItems={[
        {
          label: L.summarySearch,
          value: `“${s.q}”`,
          active: s.q.trim() !== "",
          onClear: () => s.setQ(""),
        },
        {
          label: L.statusFilter,
          value: s.status ? PRODUCTION_ORDER_STATUS_LABELS[s.status] : L.all,
          active: s.status !== null,
          onClear: () => s.setStatus(null),
        },
        {
          label: L.producerFilter,
          value: labelOf(producerOptions, s.producerId, () =>
            filterLabelOnRows(s.query.data?.items, { producerId: s.producerId }),
          ),
          active: s.producerId !== null,
          onClear: () => s.setProducerId(null),
        },
        {
          label: L.warehouseFilter,
          value: labelOf(warehouseOptions, s.warehouseId, () =>
            filterLabelOnRows(s.query.data?.items, { warehouseId: s.warehouseId }),
          ),
          active: s.warehouseId !== null,
          onClear: () => s.setWarehouseId(null),
        },
        columnSummaryItem(columns),
        // Chỉ chip của nhóm đang bật (data-table-mode-a §3) — thanh kiểu Vercel vẽ mọi item truyền vào
      ].filter((item) => item.active)}
      onResetAll={() => {
        s.clearFilters();
        columns.reset();
      }}
      resetDisabled={!s.hasFilters && !columns.hasColumnConfig}
    />
  );
}
