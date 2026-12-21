"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Printer } from "lucide-react";

import {
  ADMIN_ROUTES,
  PRINT_LIST_LABELS,
  PRINT_LIST_STORAGE_KEYS,
  PRINT_METHOD_LABELS as L,
  PRINT_METHOD_PERMISSIONS,
} from "@/constants";

import { useColumnVisibility } from "@/hooks/use-column-visibility";
import { usePermissionChecker } from "@/lib/auth";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";

import { printMethodActions } from "@/features/print-method/lifecycle";
import { colourLimits, matchesMethod } from "@/features/print-method/list-filters";
import { usePrintMethods } from "@/features/print-method/queries";

import { LoadErrorState } from "@/components/backoffice/LoadErrorState";
import { withHeaderFilters } from "@/components/shared/ColumnHeaderFilter";
import { DataTable } from "@/components/shared/DataTable";
import { EmptyState } from "@/components/shared/EmptyState";
import { HeaderActions, HeaderCreateButton } from "@/components/shared/HeaderActions";
import { PageSkeleton } from "@/components/shared/PageSkeleton";
import { Button } from "@/components/ui/button";

import {
  METHOD_COLUMN_LABELS,
  METHOD_COLUMNS,
  METHOD_LOCKED_COLUMNS,
  printMethodColumns,
} from "./list-columns";
import { methodHeaderFilters } from "./method-list/method-header-filters";
import { MethodListToolbar } from "./method-list/MethodListToolbar";
import { useMethodListFilters } from "./method-list/useMethodListFilters";
import { StatusDialog } from "./StatusDialog";

import type { PrintMethod } from "@/features/print-method/types";

const IN_TABLE = "rounded-none border-0 bg-transparent py-10 whitespace-normal";

function PrintMethodListContent() {
  const router = useRouter();
  const actions = printMethodActions(usePermissionChecker());
  const query = usePrintMethods({}, { enabled: actions.read });
  // BE trả cả danh sách, không có tham số tìm: mọi lọc so ở FE trên dòng đã tải (data-table-mode-a §4.1).
  const filters = useMethodListFilters();
  const columnState = useColumnVisibility(PRINT_LIST_STORAGE_KEYS.methodColumns, METHOD_COLUMNS, {
    locked: METHOD_LOCKED_COLUMNS,
  });
  const [toggling, setToggling] = useState<PrintMethod | null>(null);
  const all = useMemo(() => query.data ?? [], [query.data]);
  const rows = all.filter((row) => matchesMethod(row, filters.filter));
  const columns = withHeaderFilters(
    printMethodColumns(actions.edit ? setToggling : null).filter((column) =>
      columnState.visible.some((key) => key === column.key),
    ),
    methodHeaderFilters(filters, colourLimits(all)),
  );

  if (query.isError)
    return (
      <LoadErrorState error={query.error} copy={L.errorCopy} onRetry={() => void query.refetch()} />
    );
  if (query.isPending && actions.read) return <PageSkeleton variant="list" />;

  return (
    <div className="surface-soft">
      <h1 className="sr-only">{L.listTitle}</h1>
      <HeaderActions>
        <HeaderCreateButton
          onClick={() => actions.create && router.push(ADMIN_ROUTES.printMethods.create)}
          disabled={!actions.create}
          aria-label={L.createAria}
          tooltip={actions.create ? L.createTooltip : L.createDenied}
        />
      </HeaderActions>
      <MethodListToolbar
        filters={filters}
        columns={columnState}
        columnLabels={METHOD_COLUMN_LABELS}
        allColumns={METHOD_COLUMNS}
      />
      <DataTable
        data={rows}
        columns={columns}
        rowKey={(row) => row.id}
        onRowClick={(row) => router.push(ADMIN_ROUTES.printMethods.detail(row.id))}
        stickyHeader
        pageSize={20}
        caption={PRINT_LIST_LABELS.caption(rows.length, all.length)}
        emptyState={
          <EmptyState
            className={IN_TABLE}
            icon={<Printer className="size-8" />}
            title={filters.active ? L.noResults : L.emptyTitle}
            description={filters.active ? undefined : L.emptyDescription}
            action={
              filters.active ? (
                <Button type="button" variant="outline" size="sm" onClick={filters.reset}>
                  {L.clearFilters}
                </Button>
              ) : undefined
            }
          />
        }
      />
      {toggling && <StatusDialog method={toggling} onClose={() => setToggling(null)} />}
    </div>
  );
}

/** Danh sách cách in cho người có `product-print-methods:VIEW_PAGE` (Sale, Quản lý KD, Điều phối, Quản trị). */
export function PrintMethodList() {
  return (
    <PermissionBoundary permissions={[PRINT_METHOD_PERMISSIONS.viewPage]} variant="list">
      <PrintMethodListContent />
    </PermissionBoundary>
  );
}
