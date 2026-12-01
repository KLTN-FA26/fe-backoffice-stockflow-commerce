"use client";

import { WAREHOUSE_PERMISSIONS } from "@/constants";
import { columnSummaryItem, columnToolbarProps } from "@/hooks/use-column-visibility";
import { formatDate } from "@/lib/format/date";
import { useCan } from "@/lib/auth/components/Can";
import { useWarehouseDirectory } from "@/lib/references/warehouse-options";

import { DatePicker } from "@/components/shared/DatePicker";
import { ListFilterColumn, ListToolbar } from "@/components/shared/ListToolbar";

import { LOT_TRACE_LABELS } from "../labels";
import { LOT_COLUMN_KEYS, LOT_COLUMN_LABELS } from "./lot-columns";

import type { ColumnVisibility } from "@/hooks/use-column-visibility";
import type { HeaderFilterOption } from "@/components/shared/ColumnHeaderFilter";
import type { Lot } from "../types";
import type { LotColumn } from "./lot-columns";
import type { LotTraceFilterState } from "./useLotTraceFilters";

const F = LOT_TRACE_LABELS.filters;
const C = LOT_TRACE_LABELS.columns;

/**
 * Kho để lọc: danh mục kho khi đọc được, không thì kho nhận của các lô trên trang; kho đang lọc mà không có tên thì
 * hiện chữ chung — không bao giờ hiện id (backoffice-erp-ui B17b).
 */
export function useWarehouseChoices(rows: readonly Lot[], current: string | null) {
  const canReadWarehouses = useCan(WAREHOUSE_PERMISSIONS.read);
  const directory = useWarehouseDirectory(canReadWarehouses);
  const options = new Map<string, string>();
  for (const w of directory.data ?? [])
    options.set(w.warehouseId, [w.code, w.name].filter(Boolean).join(" · "));
  for (const lot of rows) {
    const name = lot.receivingWarehouseName ?? lot.receivingWarehouseCode;
    if (lot.receivingWarehouseId && name && !options.has(lot.receivingWarehouseId))
      options.set(lot.receivingWarehouseId, name);
  }
  if (current && !options.has(current)) options.set(current, F.warehouseCurrent);
  return [...options].map(([value, label]): HeaderFilterOption => ({ value, label }));
}

const day = (value: string | null) => (value ? formatDate(value) : "…");

/**
 * Toolbar kiểu Vercel của Truy xuất lô (backoffice-erp-ui A2–A4): ô tìm mã lô (BE `lotNumber`) kéo dài; "Bộ lọc" gồm Kho
 * và khoảng ngày có biến động (BE `from` / `to` — lô có dòng sổ kho trong khoảng, KHÔNG phải ngày nhập, nên không đặt
 * trên cột Ngày nhập); chip của mọi lọc đang bật, kể cả Đơn đến từ link trang đơn (`orderId`).
 */
export function LotTraceToolbar({
  s,
  warehouses,
  columns,
  onResetColumns,
}: {
  s: LotTraceFilterState;
  warehouses: HeaderFilterOption[];
  columns: ColumnVisibility<LotColumn>;
  onResetColumns: () => void;
}) {
  const v = s.values;
  const warehouseLabel =
    warehouses.find((w) => w.value === v.warehouseId)?.label ?? F.warehouseCurrent;
  const hasRange = Boolean(v.from || v.to);
  return (
    <ListToolbar<string, never, LotColumn>
      {...columnToolbarProps(columns, LOT_COLUMN_LABELS, LOT_COLUMN_KEYS)}
      controlsIn="summary"
      search={v.lotNumber ?? ""}
      onSearchChange={(value) => s.set("lotNumber", value)}
      searchPlaceholder={F.searchPlaceholder}
      filterPanel={
        <>
          {warehouses.length > 0 && (
            <ListFilterColumn
              title={C.warehouse}
              searchPlaceholder={F.warehouseSearch}
              emptyText={F.noWarehouse}
              options={warehouses}
              isChecked={(value) => value === v.warehouseId}
              onSelect={(value) => s.set("warehouseId", value === v.warehouseId ? null : value)}
            />
          )}
          <section aria-label={F.movedTitle} className="min-w-0 px-3 py-2.5">
            <p className="text-ink-primary px-2 pb-1 text-sm font-semibold">{F.movedTitle}</p>
            <div className="grid gap-2 px-2 pt-1">
              <label className="grid gap-1">
                <span className="text-ink-tertiary text-xs">{F.from}</span>
                <DatePicker
                  quickKind="past"
                  clearable
                  value={v.from ?? ""}
                  max={v.to || undefined}
                  onChange={(value) => s.set("from", value)}
                />
              </label>
              <label className="grid gap-1">
                <span className="text-ink-tertiary text-xs">{F.to}</span>
                <DatePicker
                  quickKind="past"
                  clearable
                  value={v.to ?? ""}
                  min={v.from || undefined}
                  onChange={(value) => s.set("to", value)}
                />
              </label>
            </div>
          </section>
        </>
      }
      hasPanelFilter={Boolean(v.warehouseId) || hasRange}
      onClearPanelFilters={() => {
        s.set("warehouseId", null);
        s.set("from", null);
        s.set("to", null);
      }}
      // Chỉ chip của nhóm đang bật (data-table-mode-a §3)
      summaryItems={[
        {
          label: F.search,
          value: `“${v.lotNumber ?? ""}”`,
          active: Boolean(v.lotNumber?.trim()),
          onClear: () => s.set("lotNumber", null),
        },
        {
          label: C.sku,
          value: `“${v.sku ?? ""}”`,
          active: Boolean(v.sku?.trim()),
          onClear: () => s.set("sku", null),
        },
        {
          label: C.warehouse,
          value: warehouseLabel,
          active: Boolean(v.warehouseId),
          onClear: () => s.set("warehouseId", null),
        },
        {
          label: F.movedChip,
          value: `${day(v.from)} – ${day(v.to)}`,
          active: hasRange,
          onClear: () => {
            s.set("from", null);
            s.set("to", null);
          },
        },
        {
          label: F.orderChip,
          value: F.orderValue,
          active: Boolean(v.orderId),
          onClear: () => s.set("orderId", null),
          clearLabel: F.orderClear,
        },
        columnSummaryItem(columns),
      ].filter((item) => item.active)}
      onResetAll={() => {
        s.clear();
        onResetColumns();
      }}
      resetDisabled={!s.hasFilters && !columns.hasColumnConfig}
    />
  );
}
