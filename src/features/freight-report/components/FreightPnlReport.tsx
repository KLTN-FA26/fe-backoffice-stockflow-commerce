"use client";

import { Scale } from "lucide-react";

import { FREIGHT_REPORT_LABELS as L } from "@/constants/labels-freight";
import { FREIGHT_REPORT_PERMISSIONS } from "@/constants/permissions";

import { ApiError } from "@/lib/api/error";
import { serverErrorMessage } from "@/lib/api/error-message";
import { useCan } from "@/lib/auth/components/Can";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";

import { ServerTableBody } from "@/components/backoffice/ServerTableBody";
import { Notice } from "@/components/shared/Notice";
import { Button } from "@/components/ui/button";

import { FREIGHT_REPORT_GATE } from "../lifecycle";
import { useFreightPnl } from "../queries";
import { FREIGHT_REPORT_COPY } from "./copy";
import { FREIGHT_PNL_COLUMNS } from "./freight-pnl-columns";
import { FreightPnlFilters } from "./FreightPnlFilters";
import { FreightPnlTotals } from "./FreightPnlTotals";
import { useFreightPnlFilters } from "./useFreightPnlFilters";

function ReportContent() {
  // UI-only: BE kiểm lại `reporting-freight-pnl:READ` (VC-15, §8 O-17)
  const canRead = useCan(FREIGHT_REPORT_PERMISSIONS.read);
  const s = useFreightPnlFilters();
  const { filter, error: periodError } = s.period;
  const query = useFreightPnl(
    { ...(filter ?? s.period.range), page: s.paged.apiPage, size: s.paged.pageSize },
    { enabled: canRead && filter !== null },
  );
  const badRequest = query.isError && query.error instanceof ApiError && query.error.status === 400;
  const totals = query.data?.totals;

  return (
    <div className="surface-soft">
      <h1 className="sr-only">{L.pageTitle}</h1>
      <p className="text-ink-secondary mb-3 max-w-[68ch] text-[0.8125rem]">{L.scope}</p>
      {canRead && <FreightPnlFilters s={s} />}
      {canRead && periodError ? (
        <Notice tone="warning">{L.range[periodError]}</Notice>
      ) : badRequest ? (
        <Notice tone="danger">
          {serverErrorMessage(query.error)}{" "}
          <Button size="sm" variant="outline" onClick={() => void query.refetch()}>
            {L.retry}
          </Button>
        </Notice>
      ) : (
        <>
          {totals && <FreightPnlTotals totals={totals} />}
          {totals && totals.unpricedLoads > 0 && (
            <Notice tone="info" className="mb-3">
              {L.unpricedNote(totals.unpricedLoads)}
            </Notice>
          )}
          <ServerTableBody
            query={query}
            canRead={canRead}
            columns={FREIGHT_PNL_COLUMNS}
            rowKey={(row) => row.orderId}
            noun={L.noun}
            errorCopy={FREIGHT_REPORT_COPY}
            hasFilters={s.hasFilters}
            onClearFilters={s.clear}
            empty={{
              icon: <Scale className="size-8" />,
              title: L.emptyTitle,
              description: L.emptyDescription,
            }}
            pageSize={s.paged.pageSize}
            onPageChange={s.paged.goToPage}
            onPageSizeChange={s.paged.changePageSize}
            stickyHeader
            emptyInTable
          />
        </>
      )}
    </div>
  );
}

/**
 * Lãi lỗ vận chuyển (QUYET-DINH VC-15; HOP-DONG-API §1.12, §3.5): mỗi đơn có thùng đi trên chuyến rời kho trong kỳ — phí
 * vận chuyển thu khách phân bổ cho các thùng đó so với cước đã đặt chia theo thể tích. Không phải lợi nhuận đơn hàng (hệ thống
 * không có giá vốn). Kỳ mặc định 30 ngày giờ Việt Nam, tối đa 366 ngày; khách lọc được. Cổng trang:
 * `reporting-freight-pnl:VIEW_PAGE` + `:READ` (UI-only, BE kiểm lại).
 */
export function FreightPnlReport() {
  return (
    <PermissionBoundary permissions={FREIGHT_REPORT_GATE} variant="list">
      <ReportContent />
    </PermissionBoundary>
  );
}
