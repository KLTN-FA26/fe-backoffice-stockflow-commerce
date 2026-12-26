"use client";

import { Shapes } from "lucide-react";

import { PRINT_LIST_LABELS, PRINT_LIST_STORAGE_KEYS, PRINT_TYPE_LABELS as T } from "@/constants";

import { useColumnVisibility } from "@/hooks/use-column-visibility";
import { materialLabels, usePrintMaterials } from "@/lib/references/print-materials";

import { matchesType, typeFacetOptions } from "@/features/print-method/list-filters";

import { withHeaderFilters } from "@/components/shared/ColumnHeaderFilter";
import { DataTable } from "@/components/shared/DataTable";
import { EmptyState } from "@/components/shared/EmptyState";
import { Button } from "@/components/ui/button";

import {
  TYPE_COLUMN_LABELS,
  TYPE_COLUMNS,
  TYPE_LOCKED_COLUMNS,
  typeColumns,
  type TypeRowHandlers,
} from "../type-columns";
import { typeHeaderFilters, TypeListToolbar } from "./TypeListToolbar";
import { useTypeListFilters } from "./useTypeListFilters";

import type { PrintProductType } from "@/features/print-method/types";

const IN_TABLE = "rounded-none border-0 bg-transparent py-10 whitespace-normal";

/**
 * Tab "Loại sản phẩm in": thanh tìm / "Bộ lọc" / "Ẩn hiện cột" như trang Sản phẩm, lọc trên header cột, bảng. BE trả cả
 * danh sách loại, không có tham số tìm: lọc ở FE trên dòng đã tải (data-table-mode-a §4.1).
 */
export function TypesTab({
  types,
  handlers,
}: {
  types: readonly PrintProductType[];
  handlers: TypeRowHandlers;
}) {
  // Tên chất liệu theo hình dạng + mã: dữ liệu của trang Chất liệu in (2026-12-20).
  const names = materialLabels(usePrintMaterials().data);
  const filters = useTypeListFilters(names);
  const columnState = useColumnVisibility(PRINT_LIST_STORAGE_KEYS.typeColumns, TYPE_COLUMNS, {
    locked: TYPE_LOCKED_COLUMNS,
  });
  const facets = typeFacetOptions(types, names);
  const rows = types.filter((row) => matchesType(row, filters.filter, names));
  const columns = withHeaderFilters(
    typeColumns(handlers, names).filter((column) =>
      columnState.visible.some((key) => key === column.key),
    ),
    typeHeaderFilters(filters, facets),
  );
  return (
    <div className="space-y-0">
      <TypeListToolbar
        filters={filters}
        facets={facets}
        columns={columnState}
        columnLabels={TYPE_COLUMN_LABELS}
        allColumns={TYPE_COLUMNS}
      />
      <DataTable
        data={rows}
        columns={columns}
        rowKey={(row) => row.id}
        onRowClick={handlers.onMembers}
        stickyHeader
        pageSize={20}
        caption={PRINT_LIST_LABELS.caption(rows.length, types.length)}
        emptyState={
          <EmptyState
            className={IN_TABLE}
            icon={<Shapes className="size-8" />}
            title={filters.active ? T.noResults : T.emptyTitle}
            description={filters.active ? undefined : T.emptyDescription}
            action={
              filters.active ? (
                <Button type="button" variant="outline" size="sm" onClick={filters.reset}>
                  {T.clearFilters}
                </Button>
              ) : undefined
            }
          />
        }
      />
    </div>
  );
}
