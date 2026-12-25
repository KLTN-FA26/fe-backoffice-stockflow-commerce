"use client";

import { MARGIN_REPORT_PERMISSIONS, REPORTING_FINANCE_PERMISSIONS } from "@/constants";
import { CONTRACT_ESIGN_PATHS } from "@/constants/contract-esign";
import { FINANCE_REPORT_LABELS } from "@/constants/labels-finance-report";
import { MANAGER_HOME_LABELS as L } from "@/constants/labels-manager-home";
import { WORK_QUEUE_LABELS } from "@/constants/labels-work-queue";

import { useCan } from "@/lib/auth/components/Can";
import { presetPeriodRange } from "@/lib/finance-period";
import { formatMoneyShort } from "@/lib/format/money";
import { formatNumber } from "@/lib/format/number";

import { marginReportHref, onCostText, useMarginSummary } from "@/features/margin-report";
import { useContractSummary } from "@/features/order";
import {
  installmentsHref,
  revenueChange,
  salesReportHref,
  useFinanceOverview,
  useSalesSummary,
} from "@/features/reporting";

import { MoneyStat, MoneyStatFailed } from "@/components/shared/MoneyStat";
import { Skeleton } from "@/components/shared/Skeleton";

import type { UseQueryResult } from "@tanstack/react-query";
import type { ReactNode } from "react";
import type { DateRange } from "@/lib/date-range";
import type { FinancePeriod } from "@/lib/finance-period";

/** The place of one tile. Each reads its own call: a slow or failed one holds back nothing but itself. */
function TileSlot<T>({
  label,
  query,
  children,
}: {
  label: string;
  query: UseQueryResult<T, unknown>;
  children: (data: T) => ReactNode;
}) {
  // A figure kept from the period before would stand under the name of the period just picked
  if (query.isPending || query.isPlaceholderData)
    return <Skeleton className="h-full min-h-28 w-full" aria-busy="true" />;
  if (query.isError)
    return (
      <MoneyStatFailed label={label} message={L.loadError} onRetry={() => void query.refetch()} />
    );
  return children(query.data);
}

export function RevenueTile({ period }: { period: FinancePeriod }) {
  const query = useSalesSummary(period.range, true);
  const canOpenPage = useCan(REPORTING_FINANCE_PERMISSIONS.viewPage);
  const canReadPage = useCan(REPORTING_FINANCE_PERMISSIONS.read);
  return (
    <TileSlot label={L.revenue} query={query}>
      {(summary) => {
        const { revenue, ordersCount, averageOrderValue } = summary.current;
        return (
          <MoneyStat
            label={L.revenue}
            amount={revenue}
            delta={revenueChange(summary)}
            extra={
              ordersCount > 0
                ? L.orders(formatNumber(ordersCount), formatMoneyShort(averageOrderValue))
                : L.noOrders
            }
            href={canOpenPage && canReadPage ? salesReportHref(period) : undefined}
          />
        );
      }}
    </TileSlot>
  );
}

export function MarginTile({ range }: { range: DateRange }) {
  const filter = { basis: "ORDERS", from: range.from, to: range.to } as const;
  const query = useMarginSummary(filter, true);
  const canOpen = useCan(MARGIN_REPORT_PERMISSIONS.viewPage);
  return (
    <TileSlot label={L.margin} query={query}>
      {({ total }) => (
        <MoneyStat
          label={L.margin}
          amount={total.marginAmount}
          extra={onCostText(total.marginOnCostPercent)}
          href={canOpen ? marginReportHref(filter) : undefined}
        />
      )}
    </TileSlot>
  );
}

export function OverdueTile() {
  const label = FINANCE_REPORT_LABELS.tiles.overdueReceivable;
  // The debt of today, whichever period is picked: always the same call, so picking one reads nothing here again
  const query = useFinanceOverview(presetPeriodRange("month"), true);
  const canOpen = useCan(REPORTING_FINANCE_PERMISSIONS.viewPage);
  return (
    <TileSlot label={label} query={query}>
      {({ overdueReceivable: { amount, items, customers } }) => (
        <MoneyStat
          label={label}
          amount={amount}
          tone="danger"
          extra={items > 0 ? L.overdueOf(formatNumber(items), formatNumber(customers)) : undefined}
          href={canOpen ? installmentsHref("OVERDUE_RECEIVABLE") : undefined}
        />
      )}
    </TileSlot>
  );
}

export function ContractsTile() {
  const label = WORK_QUEUE_LABELS.rows.contractAwaitingCustomer;
  const query = useContractSummary(true);
  return (
    <TileSlot label={label} query={query}>
      {(summary) =>
        // The server leaves out the statuses that hold no contract
        summary?.byStatus && (
          <MoneyStat
            label={label}
            value={formatNumber(summary.byStatus.SENT ?? 0)}
            tone="warning"
            extra={
              summary.overdueToSign
                ? L.contractsLate(formatNumber(summary.overdueToSign))
                : undefined
            }
            href={`${CONTRACT_ESIGN_PATHS.route}?status=SENT`}
          />
        )
      }
    </TileSlot>
  );
}
