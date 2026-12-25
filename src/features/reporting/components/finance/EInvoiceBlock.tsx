"use client";

import Link from "next/link";
import { cn } from "cn";

import { EINVOICE_PERMISSIONS } from "@/constants/einvoice";
import { FINANCE_REPORT_LABELS } from "@/constants/labels-finance-report";

import { useCan } from "@/lib/auth/components/Can";
import { formatNumber } from "@/lib/format/number";

import {
  issuedInvoicesHref,
  lateInvoicesHref,
  rejectedInvoicesHref,
  signatureInvoicesHref,
  stuckInvoicesHref,
} from "../../finance-selectors";

import { FinanceCard } from "./FinanceCard";

import type { DateRange } from "@/lib/date-range";
import type { FinanceOverview } from "../../types";

const L = FINANCE_REPORT_LABELS.einvoices;
const ROW = "flex items-center justify-between gap-3 px-1.5 py-2";

/**
 * Hoá đơn điện tử: phát hành và phát hành trễ trong kỳ, rồi những gì đang mắc lúc này (gửi quá 30 phút, bị từ chối, lỗi chữ
 * ký; số tô đỏ khi > 0). Mỗi dòng mở danh sách hoá đơn với bộ lọc của nó, chỉ với người mở được danh sách đó. Con số lấy từ
 * cùng một lần gọi tổng quan.
 */
export function EInvoiceBlock({
  einvoices,
  range,
}: {
  einvoices: FinanceOverview["einvoices"];
  range: DateRange;
}) {
  const canOpen = useCan(EINVOICE_PERMISSIONS.viewPage);
  const rows = [
    { label: L.issued, value: einvoices.issued, href: issuedInvoicesHref(range) },
    { label: L.late, value: einvoices.issuedLate, href: lateInvoicesHref(range) },
    { label: L.stuck, value: einvoices.stuck, href: stuckInvoicesHref(einvoices.stuckSince) },
    { label: L.rejected, value: einvoices.rejected, href: rejectedInvoicesHref(), alert: true },
    {
      label: L.signatureInvalid,
      value: einvoices.signatureInvalid,
      href: signatureInvoicesHref(),
      alert: true,
    },
  ];
  return (
    <FinanceCard title={L.title} isPending={false} isError={false} onRetry={() => undefined}>
      <ul className="divide-y divide-(--table-line) text-[0.8125rem]">
        {rows.map(({ label, value, href, alert }) => {
          const cells = (
            <>
              <span className={canOpen ? "text-accent-text" : "text-ink-primary"}>{label}</span>
              <span
                className={cn(
                  "font-[family-name:var(--font-mono)] tabular-nums",
                  alert && value > 0 ? "text-danger font-semibold" : "text-ink-primary",
                )}
              >
                {formatNumber(value)}
              </span>
            </>
          );
          return (
            <li key={label}>
              {canOpen ? (
                <Link
                  href={href}
                  className={`${ROW} hover:bg-bg-subtle focus-visible:bg-bg-subtle focus-visible:ring-ring outline-none focus-visible:ring-2 focus-visible:ring-inset`}
                >
                  {cells}
                </Link>
              ) : (
                <div className={ROW}>{cells}</div>
              )}
            </li>
          );
        })}
      </ul>
    </FinanceCard>
  );
}
