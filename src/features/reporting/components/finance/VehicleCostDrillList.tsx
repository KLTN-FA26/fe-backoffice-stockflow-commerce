"use client";

import { useRouter } from "next/navigation";
import { Truck } from "lucide-react";

import { ADMIN_ROUTES } from "@/constants";
import { FINANCE_STORAGE_KEYS } from "@/constants/finance-report";
import { FINANCE_REPORT_LABELS } from "@/constants/labels-finance-report";
import { REPORTING_FINANCE_PERMISSIONS } from "@/constants/permissions";
import { usePagedList } from "@/hooks/use-paged-list";

import { useCan } from "@/lib/auth/components/Can";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";
import { formatDate } from "@/lib/format/date";
import { formatNumber } from "@/lib/format/number";

import { ServerTableBody } from "@/components/backoffice/ServerTableBody";
import { Notice } from "@/components/shared/Notice";

import { useVehicleCosts } from "../../finance-queries";

import { FullMoney, VEHICLE_COST_COPY } from "./finance-shared";
import { periodErrorText } from "./PeriodFilter";
import { useFinancePeriod } from "./useFinancePeriod";
import { VEHICLE_COST_COLUMNS } from "./vehicle-cost-columns";

const L = FINANCE_REPORT_LABELS.vehicleCosts;
const NO_SORT = new Set<string>();

function VehicleCostContent() {
  const router = useRouter();
  const canRead = useCan(REPORTING_FINANCE_PERMISSIONS.read);
  const { range, period } = useFinancePeriod();
  const paged = usePagedList(FINANCE_STORAGE_KEYS.vehicleCostsConfig, NO_SORT);
  // Kỳ (từ / đến) nằm trên URL như mọi trang tài chính; sai thì báo, không gọi BE
  const query = useVehicleCosts(
    { from: range?.from ?? "", to: range?.to ?? "", page: paged.apiPage, size: paged.pageSize },
    { enabled: canRead && range !== null },
  );
  const totals = query.data?.totals;
  const error = periodErrorText(period.error);
  return (
    <div className="surface-soft">
      <h1 className="sr-only">{L.pageTitle}</h1>
      {range ? (
        <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[0.8125rem]">
          <span className="text-ink-secondary">
            {L.period}: {formatDate(range.from)} – {formatDate(range.to)}
          </span>
          {totals && (
            <span className="text-ink-secondary ml-auto" aria-live="polite">
              {L.totalPrefix}{" "}
              <FullMoney amount={totals.amount} className="text-ink-primary font-semibold" /> ·{" "}
              {L.totalCounts(formatNumber(totals.trips))}
            </span>
          )}
        </div>
      ) : (
        error && <Notice tone="warning">{error}</Notice>
      )}
      {range && (
        <>
          <ServerTableBody
            query={query}
            canRead={canRead}
            columns={VEHICLE_COST_COLUMNS}
            rowKey={(row) => row.loadId}
            onRowClick={(row) => router.push(ADMIN_ROUTES.loads.detail(row.loadId))}
            noun="chuyến"
            errorCopy={VEHICLE_COST_COPY}
            hasFilters={false}
            onClearFilters={() => undefined}
            empty={{
              icon: <Truck className="size-8" />,
              title: L.emptyTitle,
              description: L.emptyDescription,
            }}
            pageSize={paged.pageSize}
            onPageChange={paged.goToPage}
            onPageSizeChange={paged.changePageSize}
            stickyHeader
            emptyInTable
          />
          <p className="text-ink-tertiary mt-2 text-xs">{L.note}</p>
        </>
      )}
    </div>
  );
}

/**
 * Chi trả — thuê xe (`GET /reports/finance/vehicle-costs?from&to`): các chuyến đã bàn giao trong kỳ (kể cả giao thất bại,
 * không gồm chuyến huỷ trước bàn giao), mới bàn giao trước, giá thuê đã thoả thuận chưa VAT; tổng khớp ô "Chi trả" của Tổng quan
 * tài chính. Bấm dòng → chuyến xe.
 */
export function VehicleCostDrillList() {
  return (
    <PermissionBoundary
      permissions={[REPORTING_FINANCE_PERMISSIONS.viewPage, REPORTING_FINANCE_PERMISSIONS.read]}
      variant="list"
    >
      <VehicleCostContent />
    </PermissionBoundary>
  );
}
