"use client";

import { useRouter } from "next/navigation";
import { Calculator } from "lucide-react";

import {
  ADMIN_ROUTES,
  COST_SHEET_PERMISSIONS,
  CUSTOMER_PERMISSIONS,
  PRINT_METHOD_PERMISSIONS,
} from "@/constants";
import { COST_SHEET_LABELS } from "@/constants/labels-cost-sheet";
import { columnSummaryItem, columnToolbarProps } from "@/hooks/use-column-visibility";
import { useCan } from "@/lib/auth/components/Can";
import { ServerTableBody } from "@/components/backoffice/ServerTableBody";
import { withHeaderFilters } from "@/components/shared/ColumnHeaderFilter";
import { ListToolbar } from "@/components/shared/ListToolbar";

import { usePrintProductTypes, useCostSheets } from "../../queries";
import { COST_SHEET_COPY } from "../shared";
import { COST_SHEET_COLUMNS, customerFilterColumn } from "./cost-sheet-columns";
import { filterChips } from "./filter-chips";
import { costSheetHeaderFilters, STATE_OPTIONS } from "./sheet-header-filters";
import { COST_SHEET_COLUMN_KEYS } from "./useCostSheetFilters";

import type { COST_SHEET_LIST_STATES } from "@/constants/quote-costing";
import type { usePagedList } from "@/hooks/use-paged-list";
import type { CostSheet } from "../../types";
import type { CostSheetColumn, CostSheetFilters } from "./useCostSheetFilters";

const L = COST_SHEET_LABELS;
const S = L.summary;
const COLUMN_LABELS: Record<CostSheetColumn, string> = L.col;
type ListState = (typeof COST_SHEET_LIST_STATES)[number];

/**
 * Type filter options: the catalogue for those who read print methods (`product-print-methods:READ`), else the types
 * of the rows on screen (the Accountant), always keeping the one chosen so its chip can be named.
 */
function useTypeOptions(rows: readonly CostSheet[] | undefined, chosen: string) {
  const canBrowse = useCan(PRINT_METHOD_PERMISSIONS.read);
  const catalogue = usePrintProductTypes(canBrowse);
  const fromRows = new Map(
    (rows ?? []).flatMap((s) => (s.productType ? [[s.productType.id, s.productType.name]] : [])),
  );
  const options = catalogue.data
    ? catalogue.data.map((t) => ({ value: t.id, label: t.name }))
    : [...fromRows].map(([value, label]) => ({ value, label }));
  if (chosen && !options.some((o) => o.value === chosen))
    options.push({ value: chosen, label: S.filtered });
  return options;
}

export function CostSheetTable({
  filters,
  paged,
}: {
  filters: CostSheetFilters;
  paged: ReturnType<typeof usePagedList>;
}) {
  const router = useRouter();
  const canRead = useCan(COST_SHEET_PERMISSIONS.read);
  const canPickCustomer = useCan(CUSTOMER_PERMISSIONS.read);
  const query = useCostSheets(
    { page: paged.apiPage, size: paged.pageSize, sort: paged.apiSort, ...filters.params },
    { enabled: canRead },
  );
  const rows = query.data?.items;
  const typeOptions = useTypeOptions(rows, filters.type);
  const base = canPickCustomer
    ? COST_SHEET_COLUMNS
    : [...COST_SHEET_COLUMNS, customerFilterColumn((s) => filters.set({ customer: s.customerId }))];
  const columns = withHeaderFilters(
    base.filter((c) => filters.columns.visible.some((key) => key === c.key)),
    costSheetHeaderFilters(filters, typeOptions),
  );

  return (
    <>
      {canRead && (
        <ListToolbar<ListState, never, CostSheetColumn>
          {...columnToolbarProps(filters.columns, COLUMN_LABELS, COST_SHEET_COLUMN_KEYS)}
          controlsIn="summary"
          statusInHeader
          search={filters.sku}
          onSearchChange={(value) => filters.set({ sku: value || null })}
          searchPlaceholder={L.filter.search}
          statusOptions={STATE_OPTIONS}
          selectedStatuses={filters.state ? [filters.state] : []}
          onToggleStatus={(value) => filters.set({ state: filters.state === value ? null : value })}
          onClearStatuses={() => filters.set({ state: null })}
          hasStatusFilter={filters.state !== null}
          summaryItems={[
            ...filterChips(filters, rows ?? [], typeOptions),
            columnSummaryItem(filters.columns),
            // Only what is switched on shows as a chip (data-table-mode-a §3).
          ].filter((item) => item.active)}
          onResetAll={() => {
            filters.clear();
            filters.columns.reset();
          }}
          resetDisabled={!filters.hasFilters && !filters.columns.hasColumnConfig}
        />
      )}
      <ServerTableBody
        query={query}
        canRead={canRead}
        columns={columns}
        rowKey={(s) => s.id}
        onRowClick={(s) => router.push(ADMIN_ROUTES.costSheets.detail(s.id))}
        noun="giá vốn"
        errorCopy={COST_SHEET_COPY}
        hasFilters={filters.hasFilters}
        onClearFilters={filters.clear}
        empty={{
          icon: <Calculator className="size-8" />,
          title: L.emptyTitle,
          description: L.emptyDescription,
        }}
        pageSize={paged.pageSize}
        onPageChange={paged.goToPage}
        onPageSizeChange={paged.changePageSize}
        sorting={paged.sorting}
        stickyHeader
        emptyInTable
      />
    </>
  );
}
