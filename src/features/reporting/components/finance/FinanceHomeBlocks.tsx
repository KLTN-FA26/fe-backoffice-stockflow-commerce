"use client";

import { useRouter } from "next/navigation";

import { BANK_TRANSACTION_PERMISSIONS } from "@/constants/bank-transaction";
import { EINVOICE_PERMISSIONS } from "@/constants/einvoice";
import { FINANCE_LIMITS } from "@/constants/finance-report";
import { FINANCE_REPORT_LABELS } from "@/constants/labels-finance-report";
import { REPORTING_FINANCE_PERMISSIONS } from "@/constants/permissions";

import { useCan } from "@/lib/auth/components/Can";

import { DataTable } from "@/components/shared/DataTable";
import { Skeleton } from "@/components/shared/Skeleton";

import {
  useFinanceInstallments,
  useFinanceOverview,
  useRejectedEInvoices,
  useUnmatchedBankTransactions,
} from "../../finance-queries";
import { installmentsHref, receiptsHref, unmatchedBankHref } from "../../finance-selectors";

import { FinanceCard, LoadFailed } from "./FinanceCard";
import { MoneyStat } from "./MoneyStat";
import { PeriodFilter } from "./PeriodFilter";
import { bankRow, installmentRow, invoiceRow, URGENT_COLUMNS } from "./urgent-rows";
import { useFinancePeriod } from "./useFinancePeriod";

import type { UseQueryResult } from "@tanstack/react-query";
import type { UrgentRow } from "./urgent-rows";

const L = FINANCE_REPORT_LABELS.home;

/** Một nguồn của danh sách việc: không quyền → bỏ qua (không gọi BE); còn lại đợi đủ trước khi kết luận "không có việc". */
interface Source {
  readonly enabled: boolean;
  readonly query: Pick<UseQueryResult, "isPending" | "isError" | "refetch">;
}

function UrgentToday() {
  const router = useRouter();
  const canBank = useCan(BANK_TRANSACTION_PERMISSIONS.read);
  const canInvoice = useCan(EINVOICE_PERMISSIONS.read);
  const bank = useUnmatchedBankTransactions(FINANCE_LIMITS.urgentBankTransactions, canBank);
  const overdue = useFinanceInstallments({
    set: "OVERDUE",
    sort: "daysOverdue,desc",
    page: 0,
    size: FINANCE_LIMITS.urgentInstallments,
  });
  const invoices = useRejectedEInvoices(FINANCE_LIMITS.urgentEInvoices, canInvoice);
  const sources: Source[] = [
    { enabled: canBank, query: bank },
    { enabled: true, query: overdue },
    { enabled: canInvoice, query: invoices },
  ];
  const active = sources.filter((source) => source.enabled);
  const failed = active.find((source) => source.query.isError);
  const rows: UrgentRow[] = [
    ...(bank.data?.items ?? []).map(bankRow),
    ...(overdue.data?.items ?? []).slice(0, FINANCE_LIMITS.urgentInstallments).map(installmentRow),
    ...(invoices.data?.items ?? []).map(invoiceRow),
  ];
  return (
    <FinanceCard
      title={L.urgentTitle}
      isPending={!failed && active.some((source) => source.query.isPending)}
      isError={failed !== undefined}
      onRetry={() => active.forEach((source) => void source.query.refetch())}
      skeletonClass="h-[96px]"
    >
      {rows.length === 0 ? (
        <p className="text-ink-secondary text-sm">{FINANCE_REPORT_LABELS.noWork}</p>
      ) : (
        <DataTable
          columns={URGENT_COLUMNS}
          data={rows}
          rowKey={(row) => row.key}
          caption={L.urgentTitle}
          onRowClick={(row) => router.push(row.href)}
          // Every row on one page, no page choice: the size was the first render's row count, which the later
          // sources outgrew (pagination) and which no choice matched (a blank "Dòng/trang").
          pageSize={URGENT_MAX_ROWS}
          pageSizeOptions={[URGENT_MAX_ROWS]}
        />
      )}
    </FinanceCard>
  );
}

/** The most rows "Cần xử lý hôm nay" can hold: each source is capped. */
const URGENT_MAX_ROWS =
  FINANCE_LIMITS.urgentBankTransactions +
  FINANCE_LIMITS.urgentInstallments +
  FINANCE_LIMITS.urgentEInvoices;

/** Second-row span per number of extra cells (xl, 12 columns). */
const EXTRA_SPAN: Record<number, string> = {
  1: "xl:col-span-12",
  2: "xl:col-span-6",
  3: "xl:col-span-4",
};

function Cells() {
  const period = useFinancePeriod();
  const { range } = period;
  const canRead = useCan(REPORTING_FINANCE_PERMISSIONS.read);
  const query = useFinanceOverview(range, canRead);
  const overview = query.data;
  // The extra cells arrive only when the BE sends them: four on the first row, the extras share the second row
  // evenly, so it never ends in an empty slot.
  const extras = overview
    ? [overview.dueNext30, overview.dueOrOverdue, overview.dso].filter(Boolean).length
    : 0;
  const extraSpan = EXTRA_SPAN[extras] ?? "";
  return (
    <>
      <PeriodFilter state={period} />
      {range && query.isPending && <Skeleton className="h-[72px] w-full" aria-busy="true" />}
      {range && query.isError && <LoadFailed onRetry={() => void query.refetch()} />}
      {range && overview && (
        <section
          aria-label={L.cellsLabel}
          className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-12"
        >
          <MoneyStat
            label={L.overdue}
            className="xl:col-span-3"
            amount={overview.overdue.amount}
            href={installmentsHref("OVERDUE")}
            tone="danger"
          />
          <MoneyStat
            label={L.dueSoon}
            className="xl:col-span-3"
            amount={overview.dueSoon.amount}
            href={installmentsHref("DUE_SOON")}
            tone="warning"
          />
          <MoneyStat
            label={L.unmatched}
            className="xl:col-span-3"
            amount={overview.unmatched.amount}
            href={unmatchedBankHref()}
            tone="info"
          />
          <MoneyStat
            label={L.received}
            className="xl:col-span-3"
            amount={overview.received.amount}
            href={receiptsHref(range)}
            tone="positive"
          />
          {overview.dueNext30 && (
            <MoneyStat
              label={L.dueNext30}
              className={extraSpan}
              amount={overview.dueNext30.amount}
              href={installmentsHref("DUE_30")}
              tone="neutral"
            />
          )}
          {overview.dueOrOverdue && (
            <MoneyStat
              label={L.dueOrOverdue}
              className={extraSpan}
              amount={overview.dueOrOverdue.amount}
              extra={L.dueCount(overview.dueOrOverdue.items, overview.overdue.items)}
              href={installmentsHref("DUE_OR_OVERDUE")}
              tone="warning"
            />
          )}
          {overview.dso && (
            <MoneyStat
              label={L.dso}
              className={extraSpan}
              amount={null}
              emptyText={overview.dso.days == null ? L.noDso : L.dsoDays(overview.dso.days)}
              href={installmentsHref("OPEN")}
              tone="neutral"
            />
          )}
        </section>
      )}
    </>
  );
}

/**
 * Phần tài chính của "Việc của bạn" (hồ sơ Kế toán, duyệt 05/12): bộ lọc kỳ, bốn ô tiền (Quá hạn · Đến hạn 7 ngày tới · Đã
 * nhận chưa khớp đợt · Đã thu trong kỳ), ba ô thêm khi BE gửi (Dự kiến 30 ngày · Cần đòi "x đến hạn (y quá hạn)" · DSO,
 * mỗi ô bấm xuống đúng tập đợt tạo nên nó; DSO bấm xuống "Phải thu còn lại", tử số của nó) và "Cần xử lý hôm nay" (tiền về chưa gán đợt, ba đợt quá hạn nhất, hoá đơn bị từ chối),
 * đặt TRÊN các thẻ việc. Thiếu `reporting-finance:READ` → ẩn hết, không gọi BE (UI-only, BE kiểm lại).
 */
export function FinanceHomeBlocks() {
  const canRead = useCan(REPORTING_FINANCE_PERMISSIONS.read);
  if (!canRead) return null;
  return (
    <div className="mb-4 space-y-3">
      <Cells />
      <UrgentToday />
    </div>
  );
}
