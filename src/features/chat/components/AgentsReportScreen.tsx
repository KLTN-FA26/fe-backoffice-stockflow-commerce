"use client";

import { ChartColumn } from "lucide-react";

import { CHAT_PERMISSIONS } from "@/constants";
import { CHAT_REPORT_LABELS as L } from "@/constants/labels-chat-report";

import { useCan } from "@/lib/auth";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";
import { useFinancePeriod } from "@/hooks/use-finance-period";

import { PeriodFilter } from "@/components/backoffice/PeriodFilter";
import { DataTable } from "@/components/shared/DataTable";
import { EmptyState } from "@/components/shared/EmptyState";
import { Notice } from "@/components/shared/Notice";
import { PageSkeleton } from "@/components/shared/PageSkeleton";
import { Button } from "@/components/ui/button";

import { chatErrorMessage } from "../mutations";
import { useAgentsReport } from "../queries";
import { REPORT_MAX_DAYS } from "../selectors-report";

import { AGENT_COLUMNS, agentTotals } from "./agents-report-columns";
import { CsatRatings } from "./CsatRatings";

import type { DateRange } from "@/lib/date-range";

function ReportBody({ range }: { range: DateRange }) {
  const report = useAgentsReport(range.from, range.to, true);
  if (report.isPending) return <PageSkeleton variant="list" />;
  if (report.isError) {
    return (
      <Notice tone="danger">
        {chatErrorMessage(report.error)}{" "}
        <Button size="sm" variant="outline" onClick={() => void report.refetch()}>
          {L.retry}
        </Button>
      </Notice>
    );
  }
  const { agents, total } = report.data;
  if (agents.length === 0) {
    return (
      <EmptyState
        icon={<ChartColumn className="size-8" />}
        title={L.emptyTitle}
        description={L.emptyDescription}
      />
    );
  }
  return (
    <>
      <DataTable
        // Another period, another number of Sales: the page size is every row, so the total row always sums what is shown
        key={`${range.from}|${range.to}`}
        data={agents}
        columns={AGENT_COLUMNS}
        rowKey={(row) => row.agentId ?? row.agentName ?? ""}
        pageSize={agents.length}
        totals={agentTotals(report.data)}
        caption={L.caption}
      />
      <CsatRatings distribution={total.csatDistribution} />
    </>
  );
}

function ReportContent() {
  const canRead = useCan(CHAT_PERMISSIONS.superviseRead);
  // Mở ra là Tháng này như mọi báo cáo (chủ dự án chốt 25/12); link cũ có kèm ngày vẫn mở đúng khoảng đó
  const period = useFinancePeriod({ maxDays: REPORT_MAX_DAYS });
  return (
    <div className="surface-soft space-y-3">
      <h1 className="sr-only">{L.pageTitle}</h1>
      {canRead ? (
        <>
          <PeriodFilter state={period} />
          {period.range && <ReportBody range={period.range} />}
        </>
      ) : (
        <Notice tone="warning">{L.noRead}</Notice>
      )}
    </div>
  );
}

/** Báo cáo chat theo Sale (`chat-supervision:READ`): phản hồi đầu, trễ, giải quyết, CSAT. */
export function AgentsReportScreen() {
  return (
    <PermissionBoundary permissions={[CHAT_PERMISSIONS.superviseRead]}>
      <ReportContent />
    </PermissionBoundary>
  );
}
