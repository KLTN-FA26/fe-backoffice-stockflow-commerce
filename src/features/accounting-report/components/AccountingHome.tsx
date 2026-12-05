"use client";

import { parseAsString, useQueryStates } from "nuqs";
import {
  AlarmClock,
  Banknote,
  CalendarClock,
  CalendarRange,
  Gauge,
  Hourglass,
  Landmark,
  PackageCheck,
} from "lucide-react";

import { ADMIN_ROUTES } from "@/constants";
import { ACCOUNTING_REPORT_LABELS } from "@/constants/labels-accounting-report";
import { ACCOUNTING_REPORT_PERMISSIONS } from "@/constants/permissions";
import { useCan } from "@/lib/auth/components/Can";
import { formatMoney } from "@/lib/format/money";
import { formatNumber } from "@/lib/format/number";
import { Skeleton } from "@/components/shared/Skeleton";
import { StatCell, StatStrip } from "@/components/shared/StatStrip";
import { Button } from "@/components/ui/button";

import { useAccountingHome } from "../queries";
import { reportQuery, resolvePeriod } from "../selectors";

import { PeriodFilter } from "./ReportParts";

import type { DateRange } from "@/lib/date-range";
import type { CashFlow, OverdueBuckets } from "../types";

const L = ACCOUNTING_REPORT_LABELS.home;
const B = ACCOUNTING_REPORT_LABELS.buckets;
const PARSERS = { from: parseAsString, to: parseAsString };

const withQuery = (path: string, filter: Record<string, string | undefined>) => {
  const query = reportQuery(filter).toString();
  return query ? `${path}?${query}` : path;
};

/** DSO một chữ số thập phân; mẫu số 0 (không đợt nào đến mốc trong kỳ) → "—". */
function dsoText(dso: number | null | undefined): string {
  return dso == null ? "—" : L.dsoValue(formatNumber(Math.round(dso * 10) / 10));
}

function CashFlowStrip({
  flow,
  overdue,
  range,
}: {
  flow: CashFlow;
  /** Tổng quá hạn hôm nay (cùng tiền tệ) của tuổi nợ — không gồm đợt ký, như Công nợ phải thu. */
  overdue: number | undefined;
  range: DateRange;
}) {
  const money = (amount: number) => formatMoney(amount, flow.currency);
  const { dueIncludingOverdue, overdueSubset } = flow.dueCounts;
  return (
    <StatStrip columns="grid-cols-4">
      <StatCell
        label={`${L.collected} · ${L.collectedCount(flow.collectedCount)}`}
        icon={Banknote}
        tone="positive"
        mono
        value={money(flow.collected)}
        href={withQuery(ADMIN_ROUTES.reports.receiptsBook, { ...range, status: "RECORDED" })}
      />
      <StatCell
        label={L.next7}
        icon={CalendarClock}
        tone="info"
        mono
        value={money(flow.expectedNext7Days)}
      />
      <StatCell
        label={L.next30}
        icon={CalendarRange}
        tone="info"
        mono
        value={money(flow.expectedNext30Days)}
      />
      <StatCell
        label={L.beforeDelivery}
        icon={PackageCheck}
        tone="special"
        mono
        value={money(flow.beforeDeliveryWaiting)}
      />
      <StatCell
        label={L.due}
        icon={AlarmClock}
        tone={overdueSubset > 0 ? "danger" : "neutral"}
        value={L.dueCounts(dueIncludingOverdue, overdueSubset)}
      />
      <StatCell
        label={L.periodEndOwed}
        icon={Landmark}
        tone="warning"
        mono
        value={money(flow.periodEndTotalOwed)}
      />
      <StatCell label={L.dso} icon={Gauge} title={L.dsoHint} value={dsoText(flow.dso)} />
      <StatCell
        label={L.overdue}
        icon={Hourglass}
        tone="danger"
        mono
        value={overdue == null ? "—" : money(overdue)}
        href={ADMIN_ROUTES.reports.ageing}
      />
    </StatStrip>
  );
}

function BucketStrip({ buckets }: { buckets: OverdueBuckets }) {
  const href = ADMIN_ROUTES.reports.ageing;
  const money = (amount: number) => formatMoney(amount, buckets.currency);
  return (
    <StatStrip columns="grid-cols-5">
      <StatCell label={B.notYetDue} mono href={href} value={money(buckets.notYetDue)} />
      <StatCell label={B.d1to30} mono href={href} value={money(buckets.overdue1To30)} />
      <StatCell label={B.d31to60} mono href={href} value={money(buckets.overdue31To60)} />
      <StatCell label={B.d61to90} mono href={href} value={money(buckets.overdue61To90)} />
      <StatCell label={B.over90} mono href={href} value={money(buckets.overdueOver90)} />
    </StatStrip>
  );
}

/**
 * Trang chủ của Kế toán theo dòng tiền (K6, BE `GET /reports/accounting/home`), thay khối "Doanh số" của bán hàng: đã thu
 * trong kỳ, sẽ thu 7 / 30 ngày, chờ thu trước giao, đợt đến hạn "65 (38 quá hạn)", nợ cuối kỳ, DSO và tuổi nợ hôm nay.
 * Kỳ mặc định tháng này, trên URL. Ẩn hẳn khi thiếu `reporting-accounting:READ` (UI-only, BE kiểm lại).
 */
export function AccountingHome() {
  const canRead = useCan(ACCOUNTING_REPORT_PERMISSIONS.read);
  const [q, setQ] = useQueryStates(PARSERS);
  const period = resolvePeriod(q.from, q.to);
  const home = useAccountingHome(period.range, canRead && period.error === null);
  if (!canRead) return null;
  const many = (home.data?.cashFlow.length ?? 0) > 1;
  return (
    <section aria-label={L.title} className="mb-6 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h2 className="text-ink-primary text-base leading-8 font-semibold">{L.title}</h2>
        <PeriodFilter
          idPrefix="cash-flow"
          range={period.range}
          error={period.error}
          onFrom={(value) => void setQ({ from: value || null })}
          onTo={(value) => void setQ({ to: value || null })}
        />
      </div>
      {home.isError ? (
        <p role="alert" className="text-danger flex items-center gap-2 text-sm">
          {ACCOUNTING_REPORT_LABELS.loadError}
          <Button
            type="button"
            variant="link"
            size="sm"
            className="h-auto p-0"
            onClick={() => void home.refetch()}
          >
            {ACCOUNTING_REPORT_LABELS.retry}
          </Button>
        </p>
      ) : !home.data ? (
        period.error === null && (
          <Skeleton className="h-[132px] rounded-[var(--card-radius)]" aria-busy="true" />
        )
      ) : (
        <>
          {home.data.cashFlow.map((flow) => (
            <div key={flow.currency} className="space-y-1">
              {many && <p className="text-ink-tertiary text-xs">{flow.currency}</p>}
              <CashFlowStrip
                flow={flow}
                range={period.range}
                overdue={
                  home.data?.overdueBuckets.find((b) => b.currency === flow.currency)?.overdue
                }
              />
            </div>
          ))}
          {home.data.overdueBuckets.length > 0 && (
            <h3 className="text-ink-secondary pt-1 text-sm font-medium">{L.ageingTitle}</h3>
          )}
          {home.data.overdueBuckets.map((buckets) => (
            <BucketStrip key={buckets.currency} buckets={buckets} />
          ))}
        </>
      )}
    </section>
  );
}
