"use client";

import { History } from "lucide-react";

import {
  PRINT_HISTORY_LABELS as H,
  PRINT_LIST_LABELS as P,
  PRINT_LIST_STORAGE_KEYS,
  PRINT_METHOD_PERMISSIONS,
} from "@/constants";

import { useColumnVisibility } from "@/hooks/use-column-visibility";
import { usePermissionChecker } from "@/lib/auth";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";
import { materialTitle, usePrintMaterials } from "@/lib/references/print-materials";
import { useVariantOption } from "@/lib/references/variant-options";

import { usePrintHistory } from "@/features/print-method/history";
import { changeSetStarts, materialNamesOf } from "@/features/print-method/history-selectors";
import { printMethodActions } from "@/features/print-method/lifecycle";
import { usePrintMethods, usePrintProductTypes } from "@/features/print-method/queries";

import { ServerTableBody } from "@/components/backoffice/ServerTableBody";
import { HeaderOptionFilter, withHeaderFilters } from "@/components/shared/ColumnHeaderFilter";

import { historyColumns } from "./history-columns";
import { HistoryToolbar, TIER_OPTIONS } from "./HistoryToolbar";
import { useHistoryFilters } from "./useHistoryFilters";

const FILTER_TEXT = { searchPlaceholder: P.filterSearch, emptyLabel: P.filterEmpty };
/** Khoá cột theo thứ tự; thời điểm (kèm người sửa) luôn hiện (data-table-mode-a §4.2). */
const COLUMNS = ["when", "tier", "target", "changes", "reason"] as const;
type Column = (typeof COLUMNS)[number];
const LOCKED: readonly Column[] = ["when"];
const COLUMN_LABELS: Record<Column, string> = {
  when: H.colWhen,
  tier: H.colTier,
  target: H.colTarget,
  changes: H.colChanges,
  reason: H.colReason,
};

function PrintHistoryContent() {
  const actions = printMethodActions(usePermissionChecker());
  const filters = useHistoryFilters();
  const { state, set } = filters;
  const query = usePrintHistory(filters.params, actions.read);
  const methods = (usePrintMethods({}, { enabled: actions.read }).data ?? []).map((method) => ({
    value: method.id,
    label: method.name,
  }));
  const types = (usePrintProductTypes({ enabled: actions.read }).data ?? []).map((type) => ({
    value: type.id,
    label: type.name,
  }));
  const columnState = useColumnVisibility(PRINT_LIST_STORAGE_KEYS.historyColumns, COLUMNS, {
    locked: LOCKED,
  });
  const rows = query.data?.items ?? [];
  // SKU của quy cách đang lọc: có trong các dòng đã tải thì lấy luôn, không thì hỏi danh mục quy cách.
  const skuInRows = rows.find((row) => row.variantId === state.variant)?.variantSku;
  const variantLookup = useVariantOption(state.variant && !skuInRows ? state.variant : null);
  const variantSku = skuInRows ?? variantLookup.data?.sku;
  // Tên chất liệu là dữ liệu (2026-12-20): cho cột thay đổi của loại sản phẩm in và ô đang lọc.
  const printMaterials = usePrintMaterials();
  const filteredMaterial = printMaterials.data?.find((m) => m.id === state.material);

  const columns = withHeaderFilters(
    historyColumns(changeSetStarts(rows), (row) =>
      materialNamesOf(row, printMaterials.data),
    ).filter((column) => columnState.visible.some((key) => key === column.key)),
    {
      tier: (
        <HeaderOptionFilter
          label={H.colTier}
          value={state.tier}
          options={TIER_OPTIONS}
          onChange={(next) => set("tier", next)}
          {...FILTER_TEXT}
        />
      ),
      target: (
        <HeaderOptionFilter
          label={H.colTarget}
          value={state.method}
          options={methods}
          onChange={(next) => set("method", next)}
          {...FILTER_TEXT}
        />
      ),
    },
  );

  return (
    <div className="surface-soft space-y-3">
      <h1 className="sr-only">{H.listTitle}</h1>
      <HistoryToolbar
        filters={filters}
        methods={methods}
        types={types}
        variant={
          state.variant ? { id: state.variant, sku: variantSku ?? H.variantFilterUnknown } : null
        }
        material={
          state.material
            ? {
                id: state.material,
                title: filteredMaterial
                  ? materialTitle(filteredMaterial.code, filteredMaterial.shape)
                  : H.variantFilterUnknown,
              }
            : null
        }
        columns={columnState}
        columnLabels={COLUMN_LABELS}
        allColumns={COLUMNS}
      />
      <ServerTableBody
        query={query}
        canRead={actions.read}
        columns={columns}
        rowKey={(row) => row.id}
        noun={H.noun}
        errorCopy={H.errorCopy}
        hasFilters={filters.hasFilters}
        onClearFilters={filters.reset}
        empty={{
          icon: <History className="size-5" />,
          title: H.emptyTitle,
          description: H.emptyDescription,
        }}
        pageSize={filters.pageSize}
        onPageChange={filters.setPage}
        onPageSizeChange={filters.setSize}
        emptyInTable
        stickyHeader
      />
      {(query.data?.totalPages ?? 0) > 1 && (
        <p className="text-ink-tertiary text-xs">{H.pageScope}</p>
      )}
    </div>
  );
}

/**
 * Lịch sử quy tắc in (FE-02 §B4): ai sửa, lúc nào, cấp nào, trước / sau, lý do — gom theo lần lưu (`changeSetId`). Lọc
 * theo cấp, cách in, loại sản phẩm in, kiểu in, quy cách đều là tham số BE. Xem cần `product-print-methods:VIEW_PAGE` +
 * READ; chỉ đọc.
 */
export function PrintHistoryPage() {
  return (
    <PermissionBoundary permissions={[PRINT_METHOD_PERMISSIONS.viewPage]} variant="list">
      <PrintHistoryContent />
    </PermissionBoundary>
  );
}
