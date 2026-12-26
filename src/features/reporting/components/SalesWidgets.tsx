"use client";

import dynamic from "next/dynamic";

import { REPORTING_LABELS } from "@/constants/reporting";

import { formatMoney, formatNumber } from "@/lib/format";

import { Skeleton } from "@/components/shared/Skeleton";
import { CELL } from "@/components/shared/column-helpers";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

import { useOrderStatusCounts, useSalesDaily, useTopProducts } from "../queries";
import { hasSales, toStatusBars, topProductLabel, visibleStatusBars } from "../selectors";
import { ReportCard } from "./ReportCard";

import type { DateRange } from "@/lib/date-range";

const L = REPORTING_LABELS;

// recharts is heavy → separate chunk, loaded only when the section renders (api-conventions §9).
const SalesDailyChart = dynamic(() => import("./SalesDailyChart"), {
  ssr: false,
  loading: () => <Skeleton className="h-full w-full" />,
});
const OrderStatusChart = dynamic(() => import("./OrderStatusChart"), {
  ssr: false,
  loading: () => <Skeleton className="h-[280px] w-full" />,
});

/** `chartHeight`: a Tailwind height; lower where the chart only backs up a row of figures. */
export function SalesDailyWidget({
  range,
  chartHeight = "h-[300px]",
}: {
  range: DateRange;
  chartHeight?: string;
}) {
  const query = useSalesDaily(range, true);
  const rows = query.data ?? [];
  return (
    <ReportCard
      title={L.dailyTitle}
      isPending={query.isPending}
      isError={query.isError}
      isEmpty={!hasSales(rows)}
      onRetry={() => void query.refetch()}
      skeletonClass={chartHeight}
    >
      <div className={chartHeight}>
        <SalesDailyChart rows={rows} />
      </div>
    </ReportCard>
  );
}

export function TopProductsWidget({ range }: { range: DateRange }) {
  const query = useTopProducts(range, true);
  const rows = query.data ?? [];
  return (
    <ReportCard
      title={L.topTitle}
      isPending={query.isPending}
      isError={query.isError}
      isEmpty={rows.length === 0}
      onRetry={() => void query.refetch()}
    >
      <Table>
        <TableCaption className="sr-only">{L.topTitle}</TableCaption>
        <TableHeader>
          <TableRow>
            <TableHead scope="col">{L.sku}</TableHead>
            <TableHead scope="col">{L.productName}</TableHead>
            <TableHead scope="col" className="text-right">
              {L.quantitySold}
            </TableHead>
            <TableHead scope="col" className="text-right">
              {L.revenue}
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={row.sku}>
              {/* The SKU wraps after a hyphen only and the name wraps too (the cell default is one line): the card is
                  half the dashboard wide, and figures stay on one line */}
              <TableCell className={`min-w-28 break-words whitespace-normal ${CELL.sku}`}>
                {row.sku}
              </TableCell>
              <TableCell className={`min-w-32 whitespace-normal ${CELL.text}`}>
                {topProductLabel(row)}
              </TableCell>
              <TableCell className={`text-right ${CELL.number}`}>
                {formatNumber(row.quantitySold)}
              </TableCell>
              <TableCell className={`text-right ${CELL.number}`}>
                {formatMoney(row.revenue)}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </ReportCard>
  );
}

export function OrderStatusWidget() {
  const query = useOrderStatusCounts(true);
  const all = toStatusBars(query.data ?? []);
  const bars = visibleStatusBars(all);
  return (
    <ReportCard
      title={L.statusTitle}
      isPending={query.isPending}
      isError={query.isError}
      isEmpty={all.every((bar) => bar.count === 0)}
      onRetry={() => void query.refetch()}
    >
      <OrderStatusChart bars={bars} />
    </ReportCard>
  );
}
