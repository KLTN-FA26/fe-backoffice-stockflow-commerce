"use client";

import { useRouter } from "next/navigation";
import { Truck } from "lucide-react";

import { ADMIN_ROUTES } from "@/constants";
import { FINANCE_STORAGE_KEYS } from "@/constants/finance-report";
import { FINANCE_REPORT_LABELS } from "@/constants/labels-finance-report";
import { REPORTING_FINANCE_PERMISSIONS, SHIPMENT_PERMISSIONS } from "@/constants/permissions";
import { useFinancePeriod } from "@/hooks/use-finance-period";
import { usePagedList } from "@/hooks/use-paged-list";

import { useCan } from "@/lib/auth/components/Can";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";
import { formatNumber } from "@/lib/format/number";

import { PeriodFilter } from "@/components/backoffice/PeriodFilter";
import { ServerTableBody } from "@/components/backoffice/ServerTableBody";

import { useVehicleCosts } from "../../finance-queries";

import { FullMoney, VEHICLE_COST_COPY } from "./finance-shared";
import { VEHICLE_COST_COLUMNS } from "./vehicle-cost-columns";

import type { VehicleCostRow } from "../../types";

const L = FINANCE_REPORT_LABELS.vehicleCosts;
const NO_SORT = new Set<string>();

function VehicleCostContent() {
  const router = useRouter();
  const canRead = useCan(REPORTING_FINANCE_PERMISSIONS.read);
  // The trip page belongs to the warehouse: whoever may not open it is not sent to a refusal
  const canOpenTrip = useCan(SHIPMENT_PERMISSIONS.viewPage);
  const period = useFinancePeriod();
  const { range } = period;
  const paged = usePagedList(FINANCE_STORAGE_KEYS.vehicleCostsConfig, NO_SORT);
  const query = useVehicleCosts(
    { from: range?.from ?? "", to: range?.to ?? "", page: paged.apiPage, size: paged.pageSize },
    { enabled: canRead && range !== null },
  );
  const totals = query.data?.totals;
  const openTrip = canOpenTrip && {
    onRowClick: (row: VehicleCostRow) => router.push(ADMIN_ROUTES.loads.detail(row.loadId)),
  };
  return (
    <div className="surface-soft">
      <h1 className="sr-only">{L.pageTitle}</h1>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <PeriodFilter state={period} onChange={paged.resetPage} />
        {range && totals && (
          <span className="text-ink-secondary text-[0.8125rem]" aria-live="polite">
            {L.totalPrefix}{" "}
            <FullMoney amount={totals.amount} className="text-ink-primary font-semibold" /> ·{" "}
            {L.totalCounts(formatNumber(totals.trips))}
          </span>
        )}
      </div>
      {range && (
        <>
          <ServerTableBody
            query={query}
            canRead={canRead}
            columns={VEHICLE_COST_COLUMNS}
            rowKey={(row) => row.loadId}
            {...openTrip}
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
 * Chi thuê xe (`GET /reports/finance/vehicle-costs?from&to`): các chuyến đã bàn giao trong kỳ (kể cả giao thất bại, không gồm
 * chuyến huỷ trước bàn giao), mới bàn giao trước, giá thuê đã thoả thuận chưa VAT; tổng khớp ô "Chi thuê xe" của Tổng quan tài
 * chính. Bấm dòng → chuyến xe, chỉ với người mở được trang đó.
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
