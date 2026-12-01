"use client";

import { Eye, PenLine } from "lucide-react";

import { ASSISTANT_LIST_LABELS, FOLLOW_UPS_LABELS as L } from "@/constants/labels-assistant-lists";

import { withHeaderFilters } from "@/components/shared/ColumnHeaderFilter";
import { DataTable } from "@/components/shared/DataTable";
import { rowActionsColumn } from "@/components/shared/RowActionsMenu";

import { safeAdminHref } from "../../selectors";
import { followUpColumns, followUpHeaderFilters } from "./follow-up-columns";

import type { ReactNode } from "react";
import type { FollowUpColumn } from "@/constants/assistant-lists";
import type { RowAction } from "@/components/shared/RowActionsMenu";
import type { FollowUpItem } from "../../types";
import type { FollowUpFiltersState } from "./useFollowUpFilters";

/**
 * Bảng "Cần đôn đốc" (contract §3.3): đã xếp theo mức ưu tiên, lọc header chạy trên dòng đã tải. "⋯" của dòng: "Xem
 * lệnh" và — chỉ khi `onDraft` có (người xem giữ `production-orders:UPDATE`) — "Soạn tin gửi nhà sản xuất".
 */
export function FollowUpsTable({
  rows,
  filters,
  visibleColumns,
  empty,
  onDraft,
}: {
  rows: FollowUpItem[];
  filters: FollowUpFiltersState;
  visibleColumns: readonly FollowUpColumn[];
  empty: ReactNode;
  /** Vắng = không có quyền soạn tin (contract §3.3: thiếu quyền thì BE trả 403 — không hiện mục). */
  onDraft?: (row: FollowUpItem) => void;
}) {
  const columns = [
    ...followUpColumns().filter((column) =>
      visibleColumns.some((visible) => visible === column.key),
    ),
    rowActionsColumn<FollowUpItem>((row) => {
      const href = safeAdminHref(row.href);
      const actions: RowAction[] = [
        {
          label: L.viewOrder,
          icon: Eye,
          href: href ?? undefined,
          disabled: href === null,
          hint: href === null ? ASSISTANT_LIST_LABELS.noLinkHint : undefined,
        },
      ];
      if (onDraft)
        actions.push({ label: L.draftMessage, icon: PenLine, onSelect: () => onDraft(row) });
      return { label: L.rowActions(row.code), actions };
    }),
  ];
  return (
    <DataTable
      columns={withHeaderFilters(columns, followUpHeaderFilters(filters))}
      data={rows}
      rowKey={(row) => row.productionOrderId}
      emptyState={empty}
      stickyHeader
    />
  );
}
