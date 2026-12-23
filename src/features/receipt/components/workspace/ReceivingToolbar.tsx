"use client";

import { RECEIPT_COLUMNS as C, RECEIVING_LABELS, UI_LABELS } from "@/constants";
import { columnSummaryItem, columnToolbarProps } from "@/hooks/use-column-visibility";
import { ListToolbar } from "@/components/shared/ListToolbar";

import { COLUMN_LABELS } from "../list/constants";

import type { ColumnVisibility } from "@/hooks/use-column-visibility";
import type { ReceivingFilters } from "./useReceivingFilters";

const L = RECEIVING_LABELS;

/**
 * `?tab=` — giữ tên tham số cũ để link cũ (`?tab=draft`, `?tab=all`) vẫn mở đúng. Mặc định `all` ("Tất cả" đứng đầu, như
 * mọi danh sách); "Đang nhận" (`draft`) là lựa chọn, giữ trên URL.
 */
export const RECEIVING_TABS = ["all", "draft"] as const;
export type ReceivingTab = (typeof RECEIVING_TABS)[number];
export const DEFAULT_RECEIVING_TAB: ReceivingTab = "all";

export type ReceivingColumn = Exclude<(typeof C)[keyof typeof C], typeof C.CONFIRMED_AT>;

/** Cột của màn kho. "Xác nhận lúc" chỉ ở trang Phiếu nhận — màn kho gọn cho người đứng ở khu nhận hàng. */
export const RECEIVING_COLUMNS: readonly ReceivingColumn[] = [
  C.NUMBER,
  C.RECEIPT_TYPE,
  C.PRODUCTION_ORDER,
  C.CARTONS,
  C.DELIVERY_NOTE,
  C.RECEIVED_AT,
  C.STATUS,
  C.ACTIONS,
];
/** Số phiếu (link sang màn nhận) và cột thao tác luôn hiện (data-table-mode-a §4.2). */
export const LOCKED_RECEIVING_COLUMNS: readonly ReceivingColumn[] = [C.NUMBER, C.ACTIONS];

const COLUMN_NAMES = Object.fromEntries(
  RECEIVING_COLUMNS.map((column) => [column, COLUMN_LABELS[column] ?? column]),
) as Record<ReceivingColumn, string>;

/**
 * Thanh tìm + cấu hình kiểu Vercel (backoffice-erp-ui A2–A3): hàng tìm chỉ có ô tìm số phiếu; "Ẩn hiện cột" và các viên
 * lọc đang bật nằm trên thanh cấu hình (`controlsIn="summary"`). "Đang nhận / Tất cả" là tab trên bảng, lọc Loại phiếu /
 * Ngày nhận ở header cột — nên không có bảng "Bộ lọc".
 */
export function ReceivingToolbar({
  filters,
  columns,
}: {
  filters: ReceivingFilters;
  columns: ColumnVisibility<ReceivingColumn>;
}) {
  const range = filters.from || filters.to ? `${filters.from || "…"} – ${filters.to || "…"}` : "";
  return (
    <ListToolbar<never, never, ReceivingColumn>
      {...columnToolbarProps(columns, COLUMN_NAMES, RECEIVING_COLUMNS)}
      controlsIn="summary"
      search={filters.q}
      onSearchChange={filters.setQ}
      searchPlaceholder={L.searchPlaceholder}
      summaryItems={[
        // Viên tìm kiếm chỉ hiện khi đang tìm — không có viên "Chưa dùng" (như danh sách báo giá)
        ...(filters.q.trim()
          ? [
              {
                label: L.summarySearch,
                value: `“${filters.q}”`,
                active: true,
                onClear: () => filters.setQ(""),
              },
            ]
          : []),
        {
          label: L.summaryType,
          value: filters.type ? UI_LABELS.receipt.receiptType[filters.type] : L.summaryAll,
          active: filters.type !== null,
          onClear: () => filters.setType(null),
        },
        {
          label: L.summaryReceivedAt,
          value: range || L.summaryAll,
          active: range !== "",
          onClear: () => filters.setRange({ from: "", to: "" }),
        },
        columnSummaryItem(columns),
      ]}
      onResetAll={() => {
        filters.reset();
        columns.reset();
      }}
      resetDisabled={!filters.hasFilters && !columns.hasColumnConfig}
    />
  );
}
