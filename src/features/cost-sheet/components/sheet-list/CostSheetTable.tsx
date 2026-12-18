"use client";

import { MARGIN_LAYER_LABELS, COST_SHEET_STATE_LABELS } from "@/constants/labels-quote-costing";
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
import { costSheetHeaderFilters } from "./sheet-header-filters";
import { COST_SHEET_COLUMN_KEYS } from "./useCostSheetFilters";

import type { usePagedList } from "@/hooks/use-paged-list";
import type { CostSheet } from "../../types";
import type { CostSheetColumn, CostSheetFilters } from "./useCostSheetFilters";

const L = COST_SHEET_LABELS;
const S = L.summary;
const COLUMN_LABELS: Record<CostSheetColumn, string> = L.col;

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
  const named = rows?.find((s) => s.customerId === filters.customer)?.customerName;
  const base = canPickCustomer
    ? COST_SHEET_COLUMNS
    : [...COST_SHEET_COLUMNS, customerFilterColumn((s) => filters.set({ customer: s.customerId }))];
  const columns = withHeaderFilters(
    base.filter((c) => filters.columns.visible.some((key) => key === c.key)),
    costSheetHeaderFilters(filters, typeOptions),
  );
  const chip = (active: boolean, label: string, value: string, onClear: () => void) =>
    active ? [{ label, value, active: true, onClear }] : [];

  return (
    <>
      {canRead && (
        <ListToolbar<never, never, CostSheetColumn>
          {...columnToolbarProps(filters.columns, COLUMN_LABELS, COST_SHEET_COLUMN_KEYS)}
          controlsIn="summary"
          summaryItems={[
            ...chip(!!filters.sku.trim(), S.sku, `“${filters.sku.trim()}”`, () =>
              filters.set({ sku: null }),
            ),
            ...chip(!!filters.customer, S.customer, named ?? S.filtered, () =>
              filters.set({ customer: null }),
            ),
            ...chip(
              !!filters.type,
              S.type,
              typeOptions.find((o) => o.value === filters.type)?.label ?? "",
              () => filters.set({ type: null }),
            ),
            ...chip(
              !!filters.state,
              S.state,
              filters.state ? COST_SHEET_STATE_LABELS[filters.state] : "",
              () => filters.set({ state: null }),
            ),
            ...chip(
              filters.expiring !== null,
              S.expiring,
              L.days(String(filters.expiring ?? "")),
              () => filters.set({ expiring: null }),
            ),
            ...chip(filters.own, S.own, S.yes, () => filters.set({ own: null })),
            ...chip(
              !!filters.layer,
              S.layer,
              filters.layer ? MARGIN_LAYER_LABELS[filters.layer] : "",
              () => filters.set({ layer: null }),
            ),
            columnSummaryItem(filters.columns),
          ]}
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
