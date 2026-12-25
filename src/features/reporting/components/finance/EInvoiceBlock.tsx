import Link from "next/link";
import { cn } from "cn";

import { FINANCE_REPORT_LABELS } from "@/constants/labels-finance-report";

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
const COUNT = "text-ink-primary font-[family-name:var(--font-mono)] tabular-nums";
const ROW =
  "hover:bg-bg-subtle focus-visible:bg-bg-subtle flex items-center justify-between gap-3 px-1.5 py-2 outline-none";

/** Một số đếm bấm được → danh sách hoá đơn tương ứng; `alert` tô đỏ khi > 0 (bị từ chối, lỗi chữ ký). */
function CountLink({
  href,
  value,
  label,
  alert,
}: {
  href: string;
  value: number;
  label: string;
  alert?: boolean;
}) {
  return (
    <Link
      href={href}
      aria-label={`${label}: ${formatNumber(value)}`}
      className={cn(COUNT, "hover:underline", alert && value > 0 && "text-danger font-semibold")}
    >
      {formatNumber(value)}
    </Link>
  );
}

/**
 * Hoá đơn điện tử trong kỳ: đã phát hành, đang gửi quá 30 phút, bị từ chối, và "Phát hành trễ · lỗi chữ ký" (hai số, mỗi số
 * một danh sách). Mỗi số mở danh sách hoá đơn có sẵn với bộ lọc trên URL. Con số lấy từ cùng một lần gọi tổng quan.
 */
export function EInvoiceBlock({
  einvoices,
  range,
}: {
  einvoices: FinanceOverview["einvoices"];
  range: DateRange;
}) {
  return (
    <FinanceCard title={L.title} isPending={false} isError={false} onRetry={() => undefined}>
      <ul className="divide-y divide-(--table-line) text-[0.8125rem]">
        <li className={ROW}>
          <Link
            href={issuedInvoicesHref(range)}
            className="text-ink-primary flex-1 hover:underline"
          >
            {L.issued}
          </Link>
          <CountLink href={issuedInvoicesHref(range)} value={einvoices.issued} label={L.issued} />
        </li>
        <li className={ROW}>
          <Link
            href={stuckInvoicesHref(einvoices.stuckSince)}
            className="text-ink-primary flex-1 hover:underline"
          >
            {L.stuck}
          </Link>
          <CountLink
            href={stuckInvoicesHref(einvoices.stuckSince)}
            value={einvoices.stuck}
            label={L.stuck}
          />
        </li>
        <li className={ROW}>
          <Link href={rejectedInvoicesHref()} className="text-ink-primary flex-1 hover:underline">
            {L.rejected}
          </Link>
          <CountLink
            href={rejectedInvoicesHref()}
            value={einvoices.rejected}
            label={L.rejected}
            alert
          />
        </li>
        <li className={ROW}>
          <span className="text-ink-primary flex-1">{L.lateAndSignature}</span>
          <span className="flex items-center gap-1.5">
            <CountLink href={lateInvoicesHref(range)} value={einvoices.issuedLate} label={L.late} />
            <span className="text-ink-tertiary" aria-hidden>
              ·
            </span>
            <CountLink
              href={signatureInvoicesHref()}
              value={einvoices.signatureInvalid}
              label={L.signatureInvalid}
              alert
            />
          </span>
        </li>
      </ul>
    </FinanceCard>
  );
}
