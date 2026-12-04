"use client";

import { INVENTORY_ITEM_COLUMNS, INVENTORY_ITEM_PERMISSIONS, UI_LABELS } from "@/constants";
import { useCan } from "@/lib/auth";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";
import { withHeaderFilters } from "@/components/shared/ColumnHeaderFilter";
import { ListFilterColumn, ListToolbar } from "@/components/shared/ListToolbar";

import { buildInventoryItemColumns, inventoryItemViewColumn } from "./list/columns";
import { ALL_COLUMNS, COLUMN_LABELS, DEFAULT_COLUMNS, LOCKED_COLUMNS } from "./list/constants";
import { IN_STOCK_OPTIONS, itemHeaderFilters } from "./list/header-filters";
import { InventoryItemListBody } from "./list/InventoryItemListBody";
import { buildSummaryItems } from "./list/summary";
import { useInventoryItemListState } from "./list/useInventoryItemListState";
import { useItemHrefs } from "./useItemHrefs";

const L = UI_LABELS.inventoryItem;

const C = INVENTORY_ITEM_COLUMNS;

function InventoryItemListContent() {
  // READ = đọc dữ liệu (tách khỏi VIEW_PAGE mở trang): thiếu thì không gọi API.
  // UI-only — Backend phải re-check (BE `InventoryItemController` @RequiresPermission).
  const canRead = useCan(INVENTORY_ITEM_PERMISSIONS.read);
  const hrefs = useItemHrefs();
  const s = useInventoryItemListState(canRead);
  const { filters } = s;
  // Tab Kho: số đã là của một kho → không có cột "Kho"
  const columnKeys = ALL_COLUMNS.filter((c) => !(s.inWorkspace && c === C.WAREHOUSES));
  const columnOptions = columnKeys.map((c) => ({ label: COLUMN_LABELS[c] ?? c, value: c }));
  // Lọc trên header cột SKU / Mã vạch — khoá URL riêng, không ghi đè ô tìm chính (backoffice-erp-ui A5)
  const headerFilters = itemHeaderFilters({
    ...s.columnSearch,
    onSkuChange: s.setSkuFilter,
    onBarcodeChange: s.setBarcodeFilter,
    inStock: s.canReadStock ? { value: s.inStock, onChange: s.setInStock } : undefined,
  });
  const visibleColumns = [
    ...withHeaderFilters(
      buildInventoryItemColumns(hrefs.detail, {
        canReadStock: s.canReadStock,
        withWarehouses: !s.inWorkspace,
      }).filter((c) => s.config.visibleColumns.includes(c.key)),
      headerFilters,
    ),
    // "Thao tác" luôn hiện — không nằm trong COLUMN_OPTIONS của "Ẩn hiện cột"
    inventoryItemViewColumn(hrefs.detail),
  ];

  return (
    <div className="surface-soft">
      <h1 className="sr-only">{L.title}</h1>
      {/* Không có nút "Tạo mới" trên topbar: hồ sơ tạo tự động cùng biến thể (SKU) sản phẩm.
          Thiếu READ: không có dữ liệu để tìm/lọc → ẩn cả toolbar và thanh Cấu hình */}
      {canRead && (
        <ListToolbar
          search={filters.q}
          onSearchChange={(v) => void filters.setQ(v)}
          searchPlaceholder={L.searchPlaceholder}
          columnOptions={columnOptions}
          selectedColumns={s.config.visibleColumns}
          defaultColumns={DEFAULT_COLUMNS}
          lockedColumns={LOCKED_COLUMNS}
          visibleColumnCount={s.config.visibleColumns.length}
          onToggleColumn={s.toggleColumn}
          onResetColumns={() => s.updateConfig((c) => ({ ...c, visibleColumns: DEFAULT_COLUMNS }))}
          hasColumnConfig={s.hasColumnConfig}
          // "Bộ lọc": cột "Tồn kho" (chỉ SKU còn hàng) — cùng khoá URL với lọc trên header cột Tồn
          filterPanel={
            s.canReadStock ? (
              <ListFilterColumn
                title={L.inStock.title}
                searchPlaceholder={L.inStock.search}
                emptyText={L.inStock.empty}
                options={IN_STOCK_OPTIONS}
                isChecked={() => s.inStock}
                onSelect={() => s.setInStock(!s.inStock)}
              />
            ) : undefined
          }
          hasPanelFilter={s.inStock}
          onClearPanelFilters={() => s.setInStock(false)}
          summaryItems={buildSummaryItems(s)}
          onResetAll={s.resetAll}
          resetDisabled={!s.hasFilters && !s.hasColumnConfig}
          controlsIn="summary"
        />
      )}
      <InventoryItemListBody s={s} columns={visibleColumns} />
    </div>
  );
}

export function InventoryItemList() {
  return (
    <PermissionBoundary permissions={[INVENTORY_ITEM_PERMISSIONS.viewPage]} variant="list">
      <InventoryItemListContent />
    </PermissionBoundary>
  );
}
