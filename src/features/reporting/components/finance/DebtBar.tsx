"use client";

import Link from "next/link";

import { FINANCE_REPORT_LABELS } from "@/constants/labels-finance-report";

import { useFinanceInstallments, useOpenInstallmentsOf } from "../../finance-queries";
import { debtSegments, installmentsHref } from "../../finance-selectors";

import { FullMoney } from "./finance-shared";

const L = FINANCE_REPORT_LABELS.customer;
const TONE = { overdue: "bg-dot-danger", dueSoon: "bg-dot-warning" } as const;
const SET = { overdue: "OVERDUE", dueSoon: "DUE_SOON" } as const;

/**
 * Thanh cơ cấu dư nợ: quá hạn và đến hạn 7 ngày tới trên tổng đợt còn nợ; mỗi phần bấm sang danh sách đợt của khách. Chỉ vẽ
 * khi đã có đủ ba tổng (mỗi tập một lần gọi 1 dòng).
 */
export function DebtBar({ customerId }: { customerId: string }) {
  const one = { customerId, page: 0, size: 1 } as const;
  const open = useOpenInstallmentsOf(customerId);
  const overdue = useFinanceInstallments({ ...one, set: "OVERDUE" });
  const dueSoon = useFinanceInstallments({ ...one, set: "DUE_SOON" });
  if (!open.data || !overdue.data || !dueSoon.data) return null;
  const segments = debtSegments(
    open.data.totals.amount,
    overdue.data.totals.amount,
    dueSoon.data.totals.amount,
  );
  return (
    <figure aria-label={L.debtBarLabel} className="space-y-1.5">
      <div className="bg-bg-muted flex h-3.5 overflow-hidden rounded-full">
        {segments.map((segment) => (
          <span
            key={segment.key}
            className={`${TONE[segment.key]} block h-full`}
            style={{ width: `${segment.percent}%` }}
          />
        ))}
      </div>
      <figcaption className="text-ink-primary flex flex-wrap gap-x-5 gap-y-1 text-xs">
        {segments.map((segment) => (
          <Link
            key={segment.key}
            href={installmentsHref(SET[segment.key], { customerId })}
            className="flex items-center gap-1.5 hover:underline"
          >
            <span className={`${TONE[segment.key]} size-2 rounded-full`} aria-hidden />
            <span className="text-accent-text">{L[segment.key]}</span>{" "}
            <FullMoney amount={segment.amount} />
          </Link>
        ))}
      </figcaption>
    </figure>
  );
}
