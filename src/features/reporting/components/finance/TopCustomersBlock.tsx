"use client";

import Link from "next/link";

import { FINANCE_LIMITS } from "@/constants/finance-report";
import { FINANCE_REPORT_LABELS } from "@/constants/labels-finance-report";
import { RECEIVABLES_REPORT_PERMISSIONS } from "@/constants/payment";

import { useCan } from "@/lib/auth/components/Can";
import { formatMoney } from "@/lib/format/money";

import { customerDebtHref, limitPercent } from "../../finance-selectors";
import { useTopCustomers } from "../../finance-queries";

import { FinanceCard } from "./FinanceCard";

const L = FINANCE_REPORT_LABELS.topCustomers;

/**
 * Top khách theo dư nợ (`GET /reports/receivables?sort=exposure,desc&size=5`): tên khách → trang công nợ của khách, dư nợ
 * tính hạn mức đầy đủ, % hạn mức = dư nợ / hạn mức (để trống khi khách chưa có hạn mức). Khối của quyền
 * `reporting-receivables:READ` — thiếu quyền thì khối ẩn và không gọi BE (UI-only, BE kiểm lại).
 */
export function TopCustomersBlock() {
  const canRead = useCan(RECEIVABLES_REPORT_PERMISSIONS.read);
  const query = useTopCustomers(FINANCE_LIMITS.topCustomers, canRead);
  if (!canRead) return null;
  const rows = query.data?.items ?? [];
  return (
    <FinanceCard
      title={L.title}
      isPending={query.isPending}
      isError={query.isError}
      onRetry={() => void query.refetch()}
      skeletonClass="h-[160px]"
    >
      {rows.length === 0 ? (
        <p className="text-ink-secondary text-sm">{L.empty}</p>
      ) : (
        <ul className="divide-y divide-(--table-line) text-[0.8125rem]">
          {rows.map((row) => {
            const percent = limitPercent(row.exposure ?? row.receivable, row.creditLimit);
            return (
              <li key={row.customerId}>
                <Link
                  href={customerDebtHref(row.customerId)}
                  className="hover:bg-bg-subtle focus-visible:bg-bg-subtle focus-visible:ring-ring grid grid-cols-[minmax(0,1fr)_auto_6.5rem] items-center gap-3 px-1.5 py-2 outline-none focus-visible:ring-2 focus-visible:ring-inset"
                >
                  <span className="text-accent-text truncate font-medium">
                    {row.customerName ?? row.customerCode}
                  </span>
                  <span className="text-ink-primary text-right font-[family-name:var(--font-mono)] tabular-nums">
                    {formatMoney(row.exposure ?? row.receivable, "VND")}
                  </span>
                  <span className="text-ink-tertiary text-right tabular-nums">
                    {percent === null ? "" : L.limitPercent(percent)}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </FinanceCard>
  );
}
