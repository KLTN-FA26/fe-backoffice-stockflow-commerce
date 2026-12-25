"use client";

import Link from "next/link";

import { FINANCE_LIMITS, TAX_CODE_PATTERN } from "@/constants/finance-report";
import { FINANCE_REPORT_LABELS } from "@/constants/labels-finance-report";
import { PAYMENT_RECEIPT_PERMISSIONS, RECEIVABLES_REPORT_PERMISSIONS } from "@/constants/payment";
import { REPORTING_FINANCE_PERMISSIONS } from "@/constants/permissions";

import { useCan } from "@/lib/auth/components/Can";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";
import { formatMoney } from "@/lib/format/money";
import { useBreadcrumbLabel } from "@/lib/store/use-breadcrumb-labels";

import { CustomerName } from "@/components/backoffice/CustomerName";
import {
  FACT_CODE_CLASS,
  FACT_LABEL_CLASS,
  FACT_VALUE_CLASS,
} from "@/components/shared/fact-classes";

import {
  useCustomerReceipts,
  useCustomerReceivable,
  useFinanceInstallments,
} from "../../finance-queries";
import {
  agingRows,
  debtSegments,
  installmentsHref,
  limitPercent,
  taxCodeOf,
} from "../../finance-selectors";

import { AgingRows } from "./AgingRows";
import { CustomerInstallments } from "./CustomerInstallments";
import { CustomerReceipts } from "./CustomerReceipts";
import { FinanceCard, LoadFailed } from "./FinanceCard";
import { FullMoney } from "./finance-shared";

import type { CustomerReceivable, FinanceInstallmentsPage } from "../../types";

const L = FINANCE_REPORT_LABELS.customer;

/** Bộ ba "tổng" của các tập đợt (mở / quá hạn / đến hạn 7 ngày) cho thanh cơ cấu dư nợ — mỗi tập một lần gọi 1 dòng. */
function useDebtTotals(customerId: string, enabled: boolean) {
  const base = { customerId, page: 0, size: 1 } as const;
  const overdue = useFinanceInstallments({ ...base, set: "OVERDUE" }, { enabled });
  const dueSoon = useFinanceInstallments({ ...base, set: "DUE_SOON" }, { enabled });
  return { overdue, dueSoon };
}

function Header({ customerId, row }: { customerId: string; row: CustomerReceivable | undefined }) {
  const percent = limitPercent(row?.exposure ?? row?.receivable, row?.creditLimit);
  const tax = taxCodeOf(row?.customerCode, TAX_CODE_PATTERN);
  return (
    <header className="space-y-1">
      <h2 className="text-ink-primary font-[family-name:var(--font-display)] text-xl font-semibold">
        <CustomerName id={customerId} name={row?.customerName} code={row?.customerCode} />
      </h2>
      <dl className="flex flex-wrap gap-x-5 gap-y-1">
        {tax && (
          <div className="flex items-baseline gap-1.5">
            <dt className={FACT_LABEL_CLASS}>{L.taxCode}</dt>
            <dd className={`${FACT_VALUE_CLASS} ${FACT_CODE_CLASS}`}>{tax}</dd>
          </div>
        )}
        <div className="flex items-baseline gap-1.5">
          <dt className={FACT_LABEL_CLASS}>{L.creditLimit}</dt>
          <dd className={FACT_VALUE_CLASS}>
            {row?.creditLimit != null ? formatMoney(row.creditLimit, "VND") : L.noCreditLimit}
          </dd>
        </div>
        {row && (
          <div className="flex items-baseline gap-1.5">
            <dt className={FACT_LABEL_CLASS}>{L.exposure}</dt>
            <dd className={FACT_VALUE_CLASS}>
              {formatMoney(row.exposure ?? row.receivable, "VND")}
              {percent !== null && (
                <span className="text-ink-tertiary"> ({L.exposureOfLimit(percent)})</span>
              )}
            </dd>
          </div>
        )}
      </dl>
    </header>
  );
}

/** Thanh cơ cấu dư nợ: quá hạn và đến hạn 7 ngày tới trên tổng đợt còn nợ; mỗi phần bấm sang danh sách đợt của khách. */
function DebtBar({
  customerId,
  open,
  overdue,
  dueSoon,
}: {
  customerId: string;
  open: number;
  overdue: number;
  dueSoon: number;
}) {
  const segments = debtSegments(open, overdue, dueSoon);
  const tone = { overdue: "bg-dot-danger", dueSoon: "bg-dot-warning" } as const;
  const set = { overdue: "OVERDUE", dueSoon: "DUE_SOON" } as const;
  return (
    <figure aria-label={L.debtBarLabel} className="space-y-1.5">
      <div className="bg-bg-muted flex h-3.5 overflow-hidden rounded-full">
        {segments.map((segment) => (
          <span
            key={segment.key}
            className={`${tone[segment.key]} block h-full`}
            style={{ width: `${segment.percent}%` }}
          />
        ))}
      </div>
      <figcaption className="text-ink-secondary flex flex-wrap gap-x-5 gap-y-1 text-xs">
        {segments.map((segment) => (
          <Link
            key={segment.key}
            href={installmentsHref(set[segment.key], { customerId })}
            className="flex items-center gap-1.5 hover:underline"
          >
            <span className={`${tone[segment.key]} size-2 rounded-full`} aria-hidden />
            {L[segment.key]} <FullMoney amount={segment.amount} />
          </Link>
        ))}
      </figcaption>
    </figure>
  );
}

function Content({ customerId }: { customerId: string }) {
  const canDebt = useCan(RECEIVABLES_REPORT_PERMISSIONS.read);
  const canFinance = useCan(REPORTING_FINANCE_PERMISSIONS.read);
  const canReceipts = useCan(PAYMENT_RECEIPT_PERMISSIONS.read);
  const receivable = useCustomerReceivable(customerId, canDebt);
  const open = useFinanceInstallments(
    {
      set: "OPEN",
      customerId,
      sort: "dueDate,asc",
      page: 0,
      size: FINANCE_LIMITS.customerInstallments,
    },
    { enabled: canFinance },
  );
  const totals = useDebtTotals(customerId, canFinance);
  const receipts = useCustomerReceipts(customerId, FINANCE_LIMITS.customerReceipts, canReceipts);
  const row = receivable.data?.items[0];
  useBreadcrumbLabel(customerId, row?.customerName ?? undefined);
  // Chỉ nhóm có tiền (chủ dự án duyệt 23/12/2026); đợt trả khi ký quá hạn là một dòng riêng để khớp với "Quá hạn" ở trên
  const aging = row
    ? agingRows(
        {
          notYetDue: row.notYetDue ?? 0,
          overdue1To30: row.overdue1To30 ?? 0,
          overdue31To60: row.overdue31To60 ?? 0,
          overdue61To90: row.overdue61To90 ?? 0,
          overdueOver90: row.overdueOver90 ?? 0,
        },
        row.signingOverdue ?? 0,
      ).filter((bucket) => bucket.amount > 0)
    : [];
  const openTotals: FinanceInstallmentsPage["totals"] | undefined = open.data?.totals;
  const overdueTotal = totals.overdue.data?.totals.amount;
  const dueSoonTotal = totals.dueSoon.data?.totals.amount;
  return (
    <div className="surface-soft space-y-4">
      <h1 className="sr-only">{L.pageTitle}</h1>
      {canDebt && receivable.isError ? (
        <LoadFailed onRetry={() => void receivable.refetch()} />
      ) : (
        <Header customerId={customerId} row={row} />
      )}
      {canFinance &&
        openTotals !== undefined &&
        overdueTotal !== undefined &&
        dueSoonTotal !== undefined && (
          <DebtBar
            customerId={customerId}
            open={openTotals.amount}
            overdue={overdueTotal}
            dueSoon={dueSoonTotal}
          />
        )}
      {canDebt && (
        <FinanceCard
          title={L.agingTitle}
          isPending={receivable.isPending}
          isError={receivable.isError}
          onRetry={() => void receivable.refetch()}
          skeletonClass="h-[140px]"
        >
          {aging.length > 0 ? (
            <AgingRows
              rows={aging}
              hrefFor={(bucket) => installmentsHref(bucket.set, { customerId })}
            />
          ) : (
            <p className="text-ink-secondary text-sm">{L.noDebt}</p>
          )}
        </FinanceCard>
      )}
      {canFinance && (
        <FinanceCard
          title={L.installmentsTitle}
          isPending={open.isPending}
          isError={open.isError}
          onRetry={() => void open.refetch()}
          skeletonClass="h-[120px]"
        >
          <CustomerInstallments rows={open.data?.items ?? []} />
        </FinanceCard>
      )}
      {canReceipts && (
        <FinanceCard
          title={L.receiptsTitle}
          isPending={receipts.isPending}
          isError={receipts.isError}
          onRetry={() => void receipts.refetch()}
          skeletonClass="h-[120px]"
        >
          <CustomerReceipts rows={receipts.data?.items ?? []} />
        </FinanceCard>
      )}
    </div>
  );
}

/**
 * Công nợ MỘT khách (duyệt 05/12): tên, MST, hạn mức, dư nợ tính hạn mức (% hạn mức), thanh quá hạn / đến hạn 7 ngày, tuổi nợ 5
 * nhóm (`GET /reports/receivables?customerId=`, sửa lỗi gộp 61–90 với > 90), đợt chưa thu theo hạn
 * (`/reports/finance/installments?set=OPEN&customerId=`) và tiền đã thu kèm dữ liệu SePay. Mỗi khối theo quyền của chính nó.
 * Cổng trang: `reporting-receivables:VIEW_PAGE` (như danh sách công nợ).
 */
export function CustomerDebtView({ customerId }: { customerId: string }) {
  return (
    <PermissionBoundary permissions={[RECEIVABLES_REPORT_PERMISSIONS.viewPage]}>
      <Content customerId={customerId} />
    </PermissionBoundary>
  );
}
