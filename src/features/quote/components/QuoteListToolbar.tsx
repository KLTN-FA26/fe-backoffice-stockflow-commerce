"use client";

import { RESPONSIBLE_TO_ME_LABELS } from "@/constants/labels-nav";

import { columnSummaryItem, columnToolbarProps } from "@/hooks/use-column-visibility";
import { formatDate } from "@/lib/format/date";

import { CustomerName } from "@/components/backoffice/CustomerName";
import { CustomerPicker } from "@/components/backoffice/CustomerPicker";
import { ResponsibleToMeSwitch } from "@/components/backoffice/ResponsibleToMeSwitch";
import { ListFilterSection, ListToolbar } from "@/components/shared/ListToolbar";

import { QUOTE_VALID_UNTIL_LABEL, quoteStatusLabel } from "./copy";
import { QUOTE_COLUMN_LABELS, QUOTE_COLUMNS, STATUS_OPTIONS } from "./list-columns";
import { QuoteStatusTabs, quoteTabOf } from "./QuoteStatusTabs";

import type { QuoteApiStatus } from "@/constants";
import type { ColumnVisibility } from "@/hooks/use-column-visibility";
import type { QuoteStatusCounts } from "../types";
import type { QuoteColumn } from "./list-columns";
import type { QuoteListFilters } from "./useQuoteListFilters";

/** Tóm tắt lọc cột đang bật, vd `Số báo giá “0012”, Hiệu lực đến 2026-11-01 – …`. */
function columnSearchSummary({ columnFilters: f }: QuoteListFilters): string {
  const range = (label: string, from: string, to: string) =>
    (from || to) && `${label} ${from || "…"} – ${to || "…"}`;
  const parts = [
    f.qtNumber && `Số báo giá “${f.qtNumber}”`,
    range("Hiệu lực đến", f.qtValidFrom, f.qtValidTo),
    range("Ngày gửi", f.qtSentFrom, f.qtSentTo),
    range("Tổng có thuế", f.qtTotalFrom, f.qtTotalTo),
    f.qtOrder && (f.qtOrder === "yes" ? "Đã tạo đơn" : "Chưa tạo đơn"),
  ].filter(Boolean);
  return parts.join(", ");
}

/** Ngày trên URL sai định dạng → hiện nguyên chữ (`formatDate` ném lỗi với ngày không hợp lệ). */
function validUntilText(iso: string): string {
  try {
    return `≤ ${formatDate(iso)}`;
  } catch {
    return iso;
  }
}

/**
 * Thanh tìm + cấu hình kiểu Vercel (backoffice-erp-ui §2–4): hàng tìm chỉ có ô tìm; nút "Bộ lọc" + "Ẩn hiện cột" ở đầu
 * thanh cấu hình, rồi các tab trạng thái. Bảng "Bộ lọc" có cột Khách hàng (BE `customerId`), Duyệt giá (BE
 * `priceReview`) rồi Trạng thái (chọn nhiều).
 */
export function QuoteListToolbar({
  state,
  columns,
  counts,
}: {
  state: QuoteListFilters;
  columns: ColumnVisibility<QuoteColumn>;
  counts?: QuoteStatusCounts | null;
}) {
  const { filters, priceReview, project, customerId } = state;
  // The lit tab already says what it filters: no chip repeating it
  const custom = quoteTabOf(filters.status, !!priceReview.value) === null;
  return (
    <ListToolbar<QuoteApiStatus, never, QuoteColumn>
      {...columnToolbarProps(columns, QUOTE_COLUMN_LABELS, QUOTE_COLUMNS)}
      controlsIn="summary"
      search={filters.q}
      onSearchChange={(value) => void filters.setQ(value)}
      searchPlaceholder="Tìm theo số báo giá (QT-…)"
      statusOptions={STATUS_OPTIONS}
      selectedStatuses={filters.status}
      onToggleStatus={state.list.toggleStatus}
      onClearStatuses={() => void filters.setStatus([])}
      hasStatusFilter={filters.status.length > 0}
      tools={
        <>
          <QuoteStatusTabs state={state} counts={counts} />
          {/* Q-1: chỉ báo giá của khách mình phụ trách / đang lo thay */}
          <ResponsibleToMeSwitch
            checked={state.responsibleToMe.value === true}
            onCheckedChange={state.setResponsibleToMe}
          />
        </>
      }
      filterPanel={
        <>
          <ListFilterSection title="Khách hàng">
            <CustomerPicker
              idPrefix="quote-list"
              value={customerId}
              onChange={state.setCustomerId}
              mode="filter"
              labelHidden
            />
          </ListFilterSection>
          {priceReview.column}
          {project.column}
        </>
      }
      hasPanelFilter={!!customerId || !!priceReview.value || project.active}
      onClearPanelFilters={() => {
        state.setCustomerId("");
        priceReview.clear();
        project.clear();
      }}
      // bo-06: chỉ hiện ô tìm / tìm trong cột khi đang dùng — không có viên "Chưa dùng" hay "Tìm theo" (chữ kỹ thuật).
      summaryItems={[
        ...(filters.q.trim()
          ? [
              {
                label: "Tìm kiếm chính",
                value: `“${filters.q}”`,
                active: true,
                onClear: () => void filters.setQ(""),
              },
            ]
          : []),
        ...(state.hasColumnFilters
          ? [
              {
                label: "Tìm trong cột",
                value: columnSearchSummary(state),
                active: true,
                onClear: state.clearColumnFilters,
              },
            ]
          : []),
        {
          label: "Trạng thái",
          value: filters.status.map(quoteStatusLabel).join(", ") || "Tất cả",
          active: custom && filters.status.length > 0,
          onClear: () => void filters.setStatus([]),
        },
        {
          label: "Khách hàng",
          value: customerId ? <CustomerName id={customerId} link={false} /> : "Tất cả",
          active: !!customerId,
          onClear: () => state.setCustomerId(""),
        },
        { ...priceReview.summaryItem, active: custom && priceReview.summaryItem.active },
        project.summaryItem,
        {
          label: RESPONSIBLE_TO_ME_LABELS.chip,
          value: state.responsibleToMe.value
            ? RESPONSIBLE_TO_ME_LABELS.chipValue
            : RESPONSIBLE_TO_ME_LABELS.allValue,
          // Chỉ hiện khi lệch mặc định của hồ sơ; bỏ chip = về mặc định
          active: !state.responsibleToMe.isDefault,
          onClear: state.resetResponsibleToMe,
        },
        ...(state.validUntilTo
          ? [
              {
                label: QUOTE_VALID_UNTIL_LABEL,
                value: validUntilText(state.validUntilTo),
                active: true,
                onClear: state.clearValidUntilTo,
              },
            ]
          : []),
        columnSummaryItem(columns),
        // Only what is switched on shows as a chip (data-table-mode-a §3): no "Tất cả" / "8/8" pills at rest.
      ].filter((item) => item.active)}
      onResetAll={() => {
        state.clear();
        columns.reset();
      }}
      resetDisabled={!state.hasFilters && !filters.sort && !columns.hasColumnConfig}
    />
  );
}
