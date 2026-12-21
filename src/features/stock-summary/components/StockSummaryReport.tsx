"use client";

import { useState } from "react";
import { Boxes, Download } from "lucide-react";

import { STOCK_SUMMARY_PERMISSIONS } from "@/constants/permissions";
import { ApiError } from "@/lib/api/error";
import { serverErrorMessage } from "@/lib/api/error-message";
import { useCan } from "@/lib/auth/components/Can";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";
import { ServerTableBody } from "@/components/backoffice/ServerTableBody";
import { TOOLBAR_ACTION_CLASS } from "@/components/shared/ListToolbar";
import { Notice } from "@/components/shared/Notice";
import { Button } from "@/components/ui/button";

import { STOCK_SUMMARY_LABELS as L } from "../labels";
import { useExportStockSummary } from "../mutations";
import { useStockSummary } from "../queries";
import { periodErrorText } from "../selectors";

import { STOCK_SUMMARY_COPY } from "./copy";
import { STOCK_SUMMARY_COLUMNS } from "./stock-summary-columns";
import { StockSummaryFilters } from "./StockSummaryFilters";
import { StockSummaryLinesDrawer } from "./StockSummaryLinesDrawer";
import { useStockSummaryFilters } from "./useStockSummaryFilters";

import type { StockSummaryFilter } from "../selectors";
import type { StockSummaryRow } from "../types";

/** "Xuất Excel" — cả bộ lọc đang xem (không theo trang); chỉ với `reporting-stock-summary:EXPORT` (BE kiểm lại). */
function ExportButton({ filter, disabled }: { filter: StockSummaryFilter; disabled: boolean }) {
  const canExport = useCan(STOCK_SUMMARY_PERMISSIONS.export);
  const exportFile = useExportStockSummary();
  if (!canExport) return null;
  return (
    <span className="flex items-center gap-2">
      {exportFile.isError && (
        <span role="alert" className="text-danger text-xs">
          {serverErrorMessage(exportFile.error, {}, L.export.failed)}
        </span>
      )}
      <Button
        type="button"
        variant="outline"
        size="sm"
        className={TOOLBAR_ACTION_CLASS}
        disabled={disabled || exportFile.isPending}
        onClick={() => exportFile.mutate({ filter, fallbackName: L.export.fallbackName })}
      >
        <Download className="text-dot-positive size-3.5" />
        {exportFile.isPending ? L.export.exporting : L.export.action}
      </Button>
    </span>
  );
}

function ReportContent() {
  // UI-only: BE kiểm lại `reporting-stock-summary:READ` và phạm vi kho của người gọi.
  const canRead = useCan(STOCK_SUMMARY_PERMISSIONS.read);
  const s = useStockSummaryFilters();
  const [opened, setOpened] = useState<StockSummaryRow | null>(null);
  const periodError = s.period.error;
  const query = useStockSummary(
    { ...s.filter, page: s.paged.apiPage, size: s.paged.pageSize },
    { enabled: canRead && periodError === null },
  );
  const badRequest = query.isError && query.error instanceof ApiError && query.error.status === 400;

  return (
    <div className="surface-soft">
      <h1 className="sr-only">{L.pageTitle}</h1>
      {canRead && (
        <StockSummaryFilters
          s={s}
          rows={query.data?.items ?? []}
          actions={<ExportButton filter={s.filter} disabled={periodError !== null} />}
        />
      )}
      {canRead && periodError ? (
        <Notice tone="warning">{periodErrorText(periodError)}</Notice>
      ) : badRequest ? (
        <Notice tone="danger">
          {serverErrorMessage(query.error)}{" "}
          <Button size="sm" variant="outline" onClick={() => void query.refetch()}>
            {L.retry}
          </Button>
        </Notice>
      ) : (
        <ServerTableBody
          query={query}
          canRead={canRead}
          columns={STOCK_SUMMARY_COLUMNS}
          dense
          rowKey={(row) => `${row.warehouseId ?? ""}|${row.sku}|${row.ownerId ?? ""}`}
          onRowClick={(row) => setOpened(row)}
          noun={L.noun}
          errorCopy={STOCK_SUMMARY_COPY}
          hasFilters={s.hasFilters}
          onClearFilters={s.clear}
          empty={{
            icon: <Boxes className="size-8" />,
            title: L.emptyTitle,
            description: L.emptyDescription,
          }}
          pageSize={s.paged.pageSize}
          onPageChange={s.paged.goToPage}
          onPageSizeChange={s.paged.changePageSize}
          stickyHeader
        />
      )}
      <StockSummaryLinesDrawer
        row={opened}
        range={s.period.range}
        onClose={() => setOpened(null)}
      />
    </div>
  );
}

/**
 * Xuất–nhập–tồn (HOP-DONG-API-1 §E9, BE `GET /reports/stock-summary`): mỗi dòng kho × SKU × khách — tồn đầu, tám cột
 * biến động, tồn cuối (cái và thùng). Kỳ mặc định 30 ngày giờ Việt Nam, tối đa 366 ngày. Bấm dòng → các dòng sổ đã
 * tính vào báo cáo (R-1). Cổng trang: `reporting-stock-summary:VIEW_PAGE` + `:READ` (UI-only, BE kiểm lại).
 */
export function StockSummaryReport() {
  return (
    <PermissionBoundary
      permissions={[STOCK_SUMMARY_PERMISSIONS.viewPage, STOCK_SUMMARY_PERMISSIONS.read]}
      variant="list"
    >
      <ReportContent />
    </PermissionBoundary>
  );
}
