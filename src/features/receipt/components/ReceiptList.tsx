"use client";

import { useMemo } from "react";

import {
  GOODS_RECEIPT_PERMISSIONS,
  PRODUCTION_ORDER_PERMISSIONS,
  RECEIPT_COLUMNS,
  RECEIVING_LABELS,
  UI_LABELS,
} from "@/constants";
import { useCan } from "@/lib/auth";
import { withHeaderFilters } from "@/components/shared/ColumnHeaderFilter";
import { ListToolbar } from "@/components/shared/ListToolbar";

import { CreateReceiptAction } from "./create/CreateReceiptAction";
import { buildReceiptColumns } from "./list/columns";
import { COLUMN_LABELS, DEFAULT_COLUMNS, STATUS_OPTIONS } from "./list/constants";
import { receiptHeaderFilters, receiptRangeWarning } from "./list/receipt-header-filters";
import { ReceiptListBody } from "./list/ReceiptListBody";
import { buildReceiptSummary } from "./list/summary";
import { useReceiptListState } from "./list/useReceiptListState";
import { ReceiptPermissionGate } from "./ReceiptPermissionGate";

const COLUMN_OPTIONS = DEFAULT_COLUMNS.filter((c) => c !== RECEIPT_COLUMNS.ACTIONS).map((c) => ({
  label: COLUMN_LABELS[c] ?? c,
  value: c,
}));

function ReceiptListContent() {
  // READ = đọc dữ liệu (tách khỏi VIEW_PAGE mở trang — BE ADR-0004): thiếu thì không gọi API
  const canRead = useCan(GOODS_RECEIPT_PERMISSIONS.read);
  const canPickOrder = useCan(PRODUCTION_ORDER_PERMISSIONS.read);
  const s = useReceiptListState(canRead);
  const columns = useMemo(() => buildReceiptColumns(s.navigateToDetail), [s.navigateToDetail]);
  const visibleColumns = withHeaderFilters(
    columns.filter((c) => s.config.visibleColumns.includes(c.key)),
    receiptHeaderFilters(s, canPickOrder),
  );
  const rangeWarning = receiptRangeWarning(s);
  const { filters } = s;

  return (
    // Giao diện kiểu Vercel như danh sách sản phẩm (globals.css `.surface-soft`): không tiêu đề hiển
    // thị — breadcrumb là tên trang. Lập phiếu là nút "Tạo mới" trên thanh breadcrumb (backoffice-erp-ui A1).
    <div className="surface-soft">
      <h1 className="sr-only">{UI_LABELS.receipt.pageTitle}</h1>
      <CreateReceiptAction header />
      {canRead && (
        <ListToolbar
          search={filters.q}
          onSearchChange={(v) => void filters.setQ(v)}
          searchPlaceholder={RECEIVING_LABELS.searchPlaceholder}
          statusOptions={STATUS_OPTIONS}
          selectedStatuses={filters.status}
          onToggleStatus={s.toggleStatus}
          onClearStatuses={() => void filters.setStatus([])}
          hasStatusFilter={filters.status.length > 0}
          statusInHeader
          columnOptions={COLUMN_OPTIONS}
          selectedColumns={s.config.visibleColumns}
          defaultColumns={DEFAULT_COLUMNS}
          lockedColumns={[RECEIPT_COLUMNS.ACTIONS]}
          visibleColumnCount={s.visibleColumnCount}
          onToggleColumn={s.toggleColumn}
          onResetColumns={() => s.updateConfig((c) => ({ ...c, visibleColumns: DEFAULT_COLUMNS }))}
          hasColumnConfig={s.hasColumnConfig}
          summaryItems={buildReceiptSummary(s)}
          note={rangeWarning && <span role="alert">{rangeWarning}</span>}
          onResetAll={s.resetAll}
          resetDisabled={!s.hasFilters && !s.hasColumnConfig && s.sort.key === null}
          controlsIn="summary"
        />
      )}
      <ReceiptListBody s={s} columns={visibleColumns} />
    </div>
  );
}

export function ReceiptList() {
  return (
    <ReceiptPermissionGate permissions={[GOODS_RECEIPT_PERMISSIONS.viewPage]} variant="list">
      <ReceiptListContent />
    </ReceiptPermissionGate>
  );
}
