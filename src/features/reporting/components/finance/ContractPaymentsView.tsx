"use client";

import { useRouter } from "next/navigation";
import { FileSignature } from "lucide-react";

import { FINANCE_CONTRACT_SORTABLE, FINANCE_STORAGE_KEYS } from "@/constants/finance-report";
import { FINANCE_REPORT_LABELS } from "@/constants/labels-finance-report";
import { REPORTING_FINANCE_PERMISSIONS } from "@/constants/permissions";
import { useFinancePeriod } from "@/hooks/use-finance-period";
import { usePagedList } from "@/hooks/use-paged-list";

import { useCan } from "@/lib/auth/components/Can";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";
import { formatMoney } from "@/lib/format/money";
import { formatNumber } from "@/lib/format/number";

import { PeriodFilter } from "@/components/backoffice/PeriodFilter";
import { ServerTableBody } from "@/components/backoffice/ServerTableBody";
import { MoneyStat } from "@/components/shared/MoneyStat";
import { Skeleton } from "@/components/shared/Skeleton";

import { useContractPayments } from "../../finance-queries";
import { contractBarSegments, contractInstallmentsHref } from "../../finance-selectors";

import { CONTRACT_PAYMENT_COLUMNS } from "./contract-payment-columns";
import { LoadFailed } from "./FinanceCard";
import { CONTRACT_PAYMENTS_COPY } from "./finance-shared";

import type { ContractPaymentsPage } from "../../types";

const L = FINANCE_REPORT_LABELS.contracts;
/** Bốn nhóm của thanh cơ cấu: màu theo tông (xanh đã thu, đỏ quá hạn, xanh dương chưa quá hạn, xám giảm trừ). */
const SEGMENT_TONE = {
  paid: "bg-dot-positive",
  overdue: "bg-dot-danger",
  notYetDue: "bg-dot-info",
  reduced: "bg-border-strong",
} as const;

/**
 * Bốn ô tiền của các hợp đồng ký trong kỳ. Không bấm được: bảng ngay dưới là các dòng của chúng, và tập đợt của BE chưa có bộ
 * lọc theo kỳ ký nên danh sách đợt toàn công ty sẽ không khớp số trên ô.
 */
function Tiles({ totals }: { totals: ContractPaymentsPage["totals"] }) {
  return (
    <section
      aria-label={L.pageTitle}
      className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4"
    >
      <MoneyStat label={L.tiles.value} amount={totals.value} />
      <MoneyStat label={L.tiles.paid} amount={totals.paid} tone="positive" />
      <MoneyStat
        label={L.tiles.owed}
        amount={totals.owed}
        extra={L.tiles.overdueBelow(formatMoney(totals.overdue, "VND"))}
      />
      <MoneyStat label={L.tiles.notYetDue} amount={totals.notYetDue} tone="info" />
    </section>
  );
}

/** Thanh xếp chồng trên giá trị hợp đồng: đã thanh toán · quá hạn · chưa quá hạn (· đã giảm trừ). */
function StackedBar({ totals }: { totals: ContractPaymentsPage["totals"] }) {
  const segments = contractBarSegments(totals);
  return (
    <figure aria-label={L.barLabel} className="space-y-1.5">
      <div className="bg-bg-muted flex h-3.5 overflow-hidden rounded-full">
        {segments.map((segment) => (
          <span
            key={segment.key}
            className={`${SEGMENT_TONE[segment.key]} block h-full`}
            style={{ width: `${segment.percent}%` }}
            title={`${L.segments[segment.key]}: ${formatMoney(segment.amount, "VND")}`}
          />
        ))}
      </div>
      <figcaption className="text-ink-secondary flex flex-wrap gap-x-4 gap-y-1 text-xs">
        {segments.map((segment) => (
          <span key={segment.key} className="flex items-center gap-1.5">
            <span className={`${SEGMENT_TONE[segment.key]} size-2 rounded-full`} aria-hidden />
            {L.segments[segment.key]}
          </span>
        ))}
      </figcaption>
    </figure>
  );
}

function ContractPaymentsContent() {
  const router = useRouter();
  const canRead = useCan(REPORTING_FINANCE_PERMISSIONS.read);
  const period = useFinancePeriod();
  const { range } = period;
  const paged = usePagedList(FINANCE_STORAGE_KEYS.contractsConfig, FINANCE_CONTRACT_SORTABLE);
  const query = useContractPayments(
    {
      from: range?.from ?? "",
      to: range?.to ?? "",
      page: paged.apiPage,
      size: paged.pageSize,
      sort: paged.apiSort,
    },
    { enabled: canRead && range !== null },
  );
  const totals = query.data?.totals;
  return (
    <div className="surface-soft space-y-3">
      <h1 className="sr-only">{L.pageTitle}</h1>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <PeriodFilter state={period} onChange={paged.resetPage} />
        {range && totals && (
          <span className="text-ink-secondary text-[0.8125rem]" aria-live="polite">
            {L.total(formatNumber(totals.contracts))}
          </span>
        )}
      </div>
      {range && query.isPending && <Skeleton className="h-[88px] w-full" aria-busy="true" />}
      {range && query.isError && <LoadFailed onRetry={() => void query.refetch()} />}
      {range && totals && (
        <>
          <Tiles totals={totals} />
          <StackedBar totals={totals} />
        </>
      )}
      {range && (
        <section aria-label={L.tableTitle}>
          <ServerTableBody
            query={query}
            canRead={canRead}
            columns={CONTRACT_PAYMENT_COLUMNS}
            rowKey={(row) => row.contractId}
            onRowClick={(row) => router.push(contractInstallmentsHref(row.contractId))}
            sorting={paged.sorting}
            noun="hợp đồng"
            errorCopy={CONTRACT_PAYMENTS_COPY}
            hasFilters={false}
            onClearFilters={() => undefined}
            empty={{
              icon: <FileSignature className="size-8" />,
              title: L.emptyTitle,
              description: L.emptyDescription,
            }}
            pageSize={paged.pageSize}
            onPageChange={paged.goToPage}
            onPageSizeChange={paged.changePageSize}
            stickyHeader
            emptyInTable
          />
        </section>
      )}
    </div>
  );
}

/**
 * Thanh toán theo hợp đồng (duyệt 05/12; BE `GET /reports/finance/contracts?from&to`): hợp đồng ký trong kỳ — giá trị đã ký,
 * đã thanh toán, còn nợ (kèm phần quá hạn) và chưa quá hạn, thanh cơ cấu, bảng từng hợp đồng có thanh tiến độ. Bấm dòng →
 * các đợt còn nợ của hợp đồng; "Mở hợp đồng / đơn" mở khối hợp đồng ở trang đơn. Cổng: `reporting-finance:VIEW_PAGE` + `:READ`.
 */
export function ContractPaymentsView() {
  return (
    <PermissionBoundary
      permissions={[REPORTING_FINANCE_PERMISSIONS.viewPage, REPORTING_FINANCE_PERMISSIONS.read]}
      variant="list"
    >
      <ContractPaymentsContent />
    </PermissionBoundary>
  );
}
