"use client";

import { cn } from "cn";

import {
  MARGIN_REPORT_PERMISSIONS,
  REPORTING_FINANCE_PERMISSIONS,
  SALES_CONTRACT_PERMISSIONS,
} from "@/constants";
import { MANAGER_HOME_LABELS as L } from "@/constants/labels-manager-home";
import { REPORTING_READ_PERMISSION, REPORTING_URL_KEYS } from "@/constants/reporting";
import { useFinancePeriod } from "@/hooks/use-finance-period";

import { useCan } from "@/lib/auth/components/Can";

import { RebuildAction, SalesDailyWidget } from "@/features/reporting";

import { ContractsTile, MarginTile, OverdueTile, RevenueTile } from "./ManagerFigureTiles";
import { PeriodFilter } from "./PeriodFilter";

const TITLE_ID = "manager-figures";
/** One row for as many tiles as the viewer may see, so nothing is left empty at its end. */
const COLUMNS = ["", "", "sm:grid-cols-2", "sm:grid-cols-3", "sm:grid-cols-2 xl:grid-cols-4"];

/**
 * How the business is doing, under the Sales Manager's work (owner, 25/12): revenue, margin, overdue debt and the contracts
 * customers have yet to sign, each opening the rows it is made of. Top 10 SKU and the orders by status stand on Tổng quan
 * tài chính alone. A figure the viewer may not read is left out and not asked for (UI only: the server checks again).
 */
export function ManagerFigures() {
  const sales = useCan(REPORTING_READ_PERMISSION);
  const margins = useCan(MARGIN_REPORT_PERMISSIONS.read);
  const debt = useCan(REPORTING_FINANCE_PERMISSIONS.read);
  const contracts = useCan(SALES_CONTRACT_PERMISSIONS.read);
  const state = useFinancePeriod({ urlKeys: REPORTING_URL_KEYS });
  const { period, range } = state;
  const tiles = [
    sales && range && <RevenueTile key="revenue" period={period} />,
    margins && range && <MarginTile key="margin" range={range} />,
    debt && <OverdueTile key="overdue" />,
    contracts && <ContractsTile key="contracts" />,
  ].filter(Boolean);
  if (!(sales || margins || debt || contracts)) return null;
  return (
    <section aria-labelledby={TITLE_ID} className="mb-6 space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <h2 id={TITLE_ID} className="text-ink-primary text-base leading-8 font-semibold">
          {L.title}
        </h2>
        {(sales || margins) && (
          <div className="flex flex-wrap items-start justify-end gap-2">
            <PeriodFilter state={state} />
            {range && <RebuildAction range={range} />}
          </div>
        )}
      </div>
      <div className={cn("grid grid-cols-1 gap-3", COLUMNS[tiles.length])}>{tiles}</div>
      {sales && range && <SalesDailyWidget range={range} chartHeight="h-[220px]" />}
    </section>
  );
}
