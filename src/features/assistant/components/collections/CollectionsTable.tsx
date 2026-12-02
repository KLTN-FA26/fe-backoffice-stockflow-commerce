"use client";

import { Eye, PenLine } from "lucide-react";

import { ASSISTANT_LIST_LABELS, COLLECTIONS_LABELS as L } from "@/constants/labels-assistant-lists";

import { withHeaderFilters } from "@/components/shared/ColumnHeaderFilter";
import { DataTable } from "@/components/shared/DataTable";
import { rowActionsColumn } from "@/components/shared/RowActionsMenu";

import { safeAdminHref } from "../../selectors";
import { collectionColumns, collectionHeaderFilters } from "./collection-columns";

import type { ReactNode } from "react";
import type { CollectionColumn } from "@/constants/assistant-lists";
import type { CollectionItem } from "../../types";
import type { CollectionFiltersState } from "./useCollectionFilters";

/**
 * Bảng "Cần thu" (contract §2.2): đã xếp theo mức ưu tiên, lọc header chạy trên dòng đã tải. Cột "Thao tác" là MỘT nút
 * "⋯" (backoffice-erp-ui A6): "Xem đợt" (link chỉ khi `href` là trang back office) và "Soạn nhắc nợ".
 */
export function CollectionsTable({
  rows,
  filters,
  visibleColumns,
  empty,
  onDraft,
}: {
  rows: CollectionItem[];
  filters: CollectionFiltersState;
  visibleColumns: readonly CollectionColumn[];
  /** Hiện trong thân bảng khi không có dòng — bên gọi chọn loại (chưa có dữ liệu / lọc không ra). */
  empty: ReactNode;
  onDraft: (row: CollectionItem) => void;
}) {
  const columns = [
    ...collectionColumns(visibleColumns).filter((column) =>
      visibleColumns.some((visible) => visible === column.key),
    ),
    rowActionsColumn<CollectionItem>((row) => {
      const href = safeAdminHref(row.href);
      return {
        label: L.rowActions(row.contractNumber, row.label),
        actions: [
          {
            label: L.viewInstallment,
            icon: Eye,
            href: href ?? undefined,
            disabled: href === null,
            hint: href === null ? ASSISTANT_LIST_LABELS.noLinkHint : undefined,
          },
          { label: L.draftReminder, icon: PenLine, onSelect: () => onDraft(row) },
        ],
      };
    }),
  ];
  return (
    <DataTable
      columns={withHeaderFilters(columns, collectionHeaderFilters(filters))}
      data={rows}
      rowKey={(row) => row.installmentId}
      emptyState={empty}
      stickyHeader
    />
  );
}
