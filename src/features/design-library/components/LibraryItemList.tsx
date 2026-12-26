"use client";

import { Shapes } from "lucide-react";

import {
  DESIGN_LIBRARY_ERROR_COPY,
  DESIGN_LIBRARY_LABELS as L,
  DESIGN_LIBRARY_STORAGE_KEYS,
} from "@/constants";

import { useColumnVisibility } from "@/hooks/use-column-visibility";

import { ServerTableBody } from "@/components/backoffice/ServerTableBody";
import { withHeaderFilters } from "@/components/shared/ColumnHeaderFilter";

import { LIBRARY_COLUMNS, LIBRARY_LOCKED_COLUMNS, libraryColumns } from "./library-columns";
import { libraryHeaderFilters } from "./library-header-filters";
import { LibraryListToolbar } from "./LibraryListToolbar";

import type { ReactNode } from "react";
import type { useLibraryItems } from "@/features/design-library/queries";
import type { LibraryGroup, LibraryRow } from "@/features/design-library/types";
import type { RowAction } from "@/components/shared/RowActionsMenu";
import type { LibraryFilters } from "./useLibraryFilters";

/** Bảng mẫu của một tab: phân trang, sắp xếp, lọc ở server; header giữ nguyên khi không có dòng nào. */
export function LibraryItemList({
  filters,
  groups,
  query,
  canRead,
  rowActions,
  toolbarActions,
}: {
  filters: LibraryFilters;
  groups: readonly LibraryGroup[];
  query: ReturnType<typeof useLibraryItems>;
  canRead: boolean;
  rowActions: (row: LibraryRow) => readonly RowAction[];
  toolbarActions?: ReactNode;
}) {
  const columnState = useColumnVisibility(DESIGN_LIBRARY_STORAGE_KEYS.columns, LIBRARY_COLUMNS, {
    locked: LIBRARY_LOCKED_COLUMNS,
  });
  const columns = withHeaderFilters(
    libraryColumns(rowActions).filter((column) =>
      columnState.visible.some((key) => key === column.key),
    ),
    libraryHeaderFilters(filters, groups),
  );
  return (
    <>
      {canRead && (
        <LibraryListToolbar
          filters={filters}
          groups={groups}
          columns={columnState}
          actions={toolbarActions}
        />
      )}
      <ServerTableBody
        query={query}
        canRead={canRead}
        columns={columns}
        rowKey={(row) => row.id}
        noun={L.noun}
        errorCopy={DESIGN_LIBRARY_ERROR_COPY}
        hasFilters={filters.hasFilters}
        onClearFilters={filters.clear}
        rowFilter={filters.rowFilter}
        empty={{
          icon: <Shapes className="size-8" />,
          title: L.emptyTitle[filters.kind],
          description: L.emptyDescription[filters.kind],
        }}
        pageSize={filters.list.pageSize}
        onPageChange={filters.list.goToPage}
        onPageSizeChange={filters.list.changePageSize}
        sorting={filters.sorting}
        stickyHeader
        emptyInTable
      />
    </>
  );
}
