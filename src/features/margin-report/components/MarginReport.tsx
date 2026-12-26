"use client";

import { useState } from "react";
import { ChartNoAxesCombined } from "lucide-react";

import { ApiError } from "@/lib/api/error";
import { localizedServerErrorMessage } from "@/lib/api/error-message";
import { useCan } from "@/lib/auth/components/Can";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";
import { PeriodFilter } from "@/components/backoffice/PeriodFilter";
import { ServerTableBody } from "@/components/backoffice/ServerTableBody";
import { Notice } from "@/components/shared/Notice";
import { SegmentedControl } from "@/components/shared/SegmentedControl";
import { Button } from "@/components/ui/button";

import { MARGIN_REPORT_LABELS as L } from "@/constants/labels-margin-report";
import { MARGIN_REPORT_PERMISSIONS } from "@/constants";
import { MARGIN_REPORT_BASES } from "@/constants/quote-costing";
import { useMarginRows, useMarginSummary } from "../queries";
import { salesOptions, typeOptions } from "../selectors";

import { MARGIN_REPORT_COPY } from "./copy";
import { marginColumns } from "./margin-columns";
import { MarginExportButton } from "./MarginExportButton";
import { MarginFilters } from "./MarginFilters";
import { MarginRowDrawer } from "./MarginRowDrawer";
import { MarginSummaryPanel } from "./MarginSummaryPanel";
import { useMarginFilters } from "./useMarginFilters";

import type { MarginRow } from "../types";

const BASIS_OPTIONS = MARGIN_REPORT_BASES.map((basis) => ({ value: basis, label: L.basis[basis] }));

function ReportContent() {
  // UI-only: BE kiểm lại `reporting-margins:READ` (Sale 403 ở mọi đường).
  const canRead = useCan(MARGIN_REPORT_PERMISSIONS.read);
  const s = useMarginFilters();
  const [opened, setOpened] = useState<MarginRow | null>(null);
  const { filter } = s;
  // A period the server would refuse is said by the picker; nothing is asked and nothing is shown below it
  const periodOk = s.period.range !== null;
  const ready = canRead && periodOk;
  const query = useMarginRows(
    { ...filter, page: s.paged.apiPage, size: s.paged.pageSize },
    { enabled: ready },
  );
  const summary = useMarginSummary(filter, ready);
  // Lựa chọn Sale / loại in: số tổng của kỳ chưa lọc gì (trùng khoá với số tổng khi chưa lọc → không gọi thêm)
  const choices = useMarginSummary(
    { basis: filter.basis, from: filter.from, to: filter.to },
    ready,
  );
  const badRequest = query.isError && query.error instanceof ApiError && query.error.status === 400;

  return (
    <div className="surface-soft">
      <h1 className="sr-only">{L.pageTitle}</h1>
      {canRead && (
        <>
          <div className="mb-3 flex flex-wrap items-start gap-x-4 gap-y-2">
            <SegmentedControl
              pill
              label={L.basis.label}
              value={filter.basis}
              options={BASIS_OPTIONS}
              onChange={(basis) => {
                setOpened(null);
                s.setBasis(basis);
              }}
            />
            <PeriodFilter state={s.period} onChange={s.paged.resetPage} />
            <div className="ml-auto">
              <MarginExportButton filter={filter} disabled={!periodOk} />
            </div>
          </div>
          <MarginFilters
            s={s}
            sales={salesOptions(choices.data, filter.salesUserId ?? null)}
            types={typeOptions(choices.data, filter.printProductTypeId ?? null)}
          />
        </>
      )}
      {canRead && !periodOk ? null : badRequest ? (
        <Notice tone="danger">
          {localizedServerErrorMessage(query.error)}{" "}
          <Button size="sm" variant="outline" onClick={() => void query.refetch()}>
            {L.retry}
          </Button>
        </Notice>
      ) : (
        <>
          {canRead && <MarginSummaryPanel query={summary} s={s} />}
          <ServerTableBody
            query={query}
            canRead={canRead}
            columns={marginColumns(filter.basis)}
            rowKey={(row) => `${row.kind}|${row.rowId}`}
            dense
            onRowClick={setOpened}
            noun={L.noun}
            errorCopy={MARGIN_REPORT_COPY}
            hasFilters={s.hasFilters}
            onClearFilters={s.clear}
            empty={{
              icon: <ChartNoAxesCombined className="size-8" />,
              title: L.emptyTitle,
              description: L.emptyDescription,
            }}
            pageSize={s.paged.pageSize}
            onPageChange={s.paged.goToPage}
            onPageSizeChange={s.paged.changePageSize}
            emptyInTable
            stickyHeader
          />
        </>
      )}
      <MarginRowDrawer row={opened} basis={filter.basis} onClose={() => setOpened(null)} />
    </div>
  );
}

/**
 * Báo cáo biên (THIET-KE k.7, BE `GET /reports/margins/**`): biên của báo giá đã gửi / đơn đã chốt theo giá vốn và khung
 * lúc gửi — số tổng (theo vùng giá, Sale, loại in) và bảng từng chứng từ, xuất Excel. Biên âm là bán dưới giá vốn, hiện như
 * số âm. Mở ra là Tháng này (chủ dự án chốt 25/12, như mọi báo cáo). Cổng trang: `reporting-margins:VIEW_PAGE` + `:READ` (Quản lý kinh doanh, Kế toán, Quản trị; UI-only, BE kiểm lại).
 */
export function MarginReport() {
  return (
    <PermissionBoundary
      permissions={[MARGIN_REPORT_PERMISSIONS.viewPage, MARGIN_REPORT_PERMISSIONS.read]}
      variant="list"
    >
      <ReportContent />
    </PermissionBoundary>
  );
}
