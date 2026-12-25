"use client";

import { RETURN_RECEIPT_LABELS } from "@/constants/labels-return";
import { columnSummaryItem, columnToolbarProps } from "@/hooks/use-column-visibility";

import { ListToolbar } from "@/components/shared/ListToolbar";

import {
  RETURN_RECEIPT_COLUMN_LABELS,
  RETURN_RECEIPT_LIST_COLUMNS,
  RETURN_RECEIPT_STATUS_OPTIONS,
} from "./receipt-columns";

import type { ReactNode } from "react";
import type { ReturnReceiptApiStatus } from "@/constants/returns";
import type { ColumnVisibility } from "@/hooks/use-column-visibility";
import type { ReturnReceiptListColumn } from "./receipt-columns";

const L = RETURN_RECEIPT_LABELS;

/**
 * Toolbar kiểu Vercel của phiếu nhập hàng hoàn (backoffice-erp-ui A2–A3): ô tìm số phiếu (BE `search`), thanh cấu hình
 * với "Ẩn hiện cột" và chip lọc đang bật. Trạng thái lọc trên header cột (chỉ tab "Tất cả").
 */
export function ReturnReceiptListToolbar({
  tabs,
  search,
  onSearchChange,
  statuses,
  onClearStatuses,
  columns,
  onResetAll,
}: {
  /** Nhóm phiếu (`PageTabs inline`) — chỉ lọc chính bảng này nên đứng trên thanh của nó. */
  tabs: ReactNode;
  search: string;
  onSearchChange: (value: string) => void;
  statuses: readonly ReturnReceiptApiStatus[];
  onClearStatuses: () => void;
  columns: ColumnVisibility<ReturnReceiptListColumn>;
  onResetAll: () => void;
}) {
  return (
    <ListToolbar<ReturnReceiptApiStatus, never, ReturnReceiptListColumn>
      {...columnToolbarProps(columns, RETURN_RECEIPT_COLUMN_LABELS, RETURN_RECEIPT_LIST_COLUMNS)}
      controlsIn="summary"
      search={search}
      onSearchChange={onSearchChange}
      searchPlaceholder={L.searchPlaceholder}
      tools={tabs}
      summaryItems={[
        {
          label: "Tìm kiếm chính",
          value: `“${search}”`,
          active: search.trim() !== "",
          onClear: () => onSearchChange(""),
        },
        {
          label: L.statusFilter,
          value: RETURN_RECEIPT_STATUS_OPTIONS.filter((o) => statuses.includes(o.value))
            .map((o) => o.label)
            .join(", "),
          active: statuses.length > 0,
          onClear: onClearStatuses,
        },
        columnSummaryItem(columns),
        // Chỉ chip của nhóm đang bật (data-table-mode-a §3)
      ].filter((item) => item.active)}
      onResetAll={onResetAll}
      resetDisabled={!search && statuses.length === 0 && !columns.hasColumnConfig}
    />
  );
}
