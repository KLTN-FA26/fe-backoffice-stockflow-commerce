"use client";

import { Scale } from "lucide-react";

import { FREIGHT_PNL_PERMISSIONS } from "@/constants/permissions";
import { FREIGHT_PNL_LABELS as L } from "@/constants/labels-freight-pnl";
import { useCan } from "@/lib/auth/components/Can";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";
import { ServerTableBody } from "@/components/backoffice/ServerTableBody";
import { Notice } from "@/components/shared/Notice";
import { Button } from "@/components/ui/button";

import { useFreightPnl } from "../queries";
import { freightPnlErrorMessage, isLoss } from "../selectors";

import { FREIGHT_PNL_COPY } from "./copy";
import { FREIGHT_PNL_COLUMNS } from "./freight-pnl-columns";
import { FreightPnlFilters } from "./FreightPnlFilters";
import { FreightPnlSummary } from "./FreightPnlSummary";
import { NotPricedExplanation } from "./NotPricedExplanation";
import { useFreightPnlFilters } from "./useFreightPnlFilters";

function ReportContent() {
  // UI-only: BE kiểm lại `reporting-freight-pnl:READ`.
  const canRead = useCan(FREIGHT_PNL_PERMISSIONS.read);
  const s = useFreightPnlFilters();
  const periodError = s.period.error;
  const query = useFreightPnl(
    { ...s.filter, page: s.paged.apiPage, size: s.paged.pageSize, sort: s.paged.apiSort },
    { enabled: canRead && periodError === null },
  );
  // 400 kỳ sai / 404 khách không còn: câu tiếng Việt và việc cần làm thay cho bảng lỗi chung.
  const refusal = query.isError ? freightPnlErrorMessage(query.error) : null;
  const totals = periodError === null ? query.data?.totals : undefined;

  return (
    <div className="surface-soft">
      <h1 className="sr-only">{L.pageTitle}</h1>
      <p className="text-ink-tertiary mb-3 text-xs">
        {L.internal} {L.periodBasis}
      </p>
      {canRead && <FreightPnlFilters s={s} />}
      {totals && totals.orders > 0 && <FreightPnlSummary totals={totals} />}
      {canRead && periodError ? (
        <Notice tone="warning">{L.range[periodError]}</Notice>
      ) : refusal ? (
        <Notice tone="danger">
          {refusal}{" "}
          <Button size="sm" variant="outline" onClick={() => void query.refetch()}>
            {L.retry}
          </Button>
        </Notice>
      ) : (
        <>
          {canRead && (
            <p className="text-ink-tertiary mb-1 text-xs">
              {L.actualCostMissing} {L.sortNote}
            </p>
          )}
          <ServerTableBody
            query={query}
            canRead={canRead}
            columns={FREIGHT_PNL_COLUMNS}
            sorting={s.paged.sorting}
            rowKey={(row) => row.orderId}
            flagRow={isLoss}
            noun={L.noun}
            errorCopy={FREIGHT_PNL_COPY}
            hasFilters={!!s.customerId}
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
          />
        </>
      )}
      {canRead && <NotPricedExplanation />}
    </div>
  );
}

/**
 * Báo cáo lãi / lỗ vận chuyển (VC-15, quyết định chủ dự án 04/12/2026; BE `GET /reports/freight-pnl`): mỗi đơn trong kỳ —
 * phí vận chuyển thu khách so với chi phí xe và ngân sách xe lúc gửi báo giá — lỗ nặng nhất trước, cùng tổng của bộ lọc.
 * Cổng trang: `reporting-freight-pnl:VIEW_PAGE` + `:READ` (UI-only, BE kiểm lại) — Sale không có.
 */
export function FreightPnlReport() {
  return (
    <PermissionBoundary
      permissions={[FREIGHT_PNL_PERMISSIONS.viewPage, FREIGHT_PNL_PERMISSIONS.read]}
      variant="list"
    >
      <ReportContent />
    </PermissionBoundary>
  );
}
