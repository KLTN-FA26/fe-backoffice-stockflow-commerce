"use client";

import Link from "next/link";

import { EINVOICE_STATUS_BY_API } from "@/constants/einvoice";
import { ADJUSTMENT_DIRECTION_LABELS, EINVOICE_TYPE_LABELS } from "@/constants/labels-einvoice";
import { formatMoney } from "@/lib/format";
import { formatDate } from "@/lib/format/date";
import { CELL } from "@/components/shared/column-helpers";
import { FACT_LABEL_CLASS, FACT_VALUE_CLASS } from "@/components/shared/fact-classes";
import { StatusDot } from "@/components/shared/StatusDot";

import { MONO } from "./copy";

import type { ReactNode } from "react";
import type {
  AdjustmentDirection,
  EInvoiceStatusRead,
  EInvoiceTypeRead,
  EInvoiceUnknown,
} from "@/constants/einvoice";

const EMPTY = "—";

export function MoneyCell({ amount, currency = "VND" }: { amount: number; currency?: string }) {
  return <span className={`${MONO} font-medium`}>{formatMoney(amount, currency)}</span>;
}

export function DateCell({ iso }: { iso: string | null | undefined }) {
  return <span className="text-ink-secondary tabular-nums">{iso ? formatDate(iso) : EMPTY}</span>;
}

/** Trạng thái hoá đơn qua `StatusDot` (domain `invoice`, nhãn ở status-map). */
export function EInvoiceStatusDot({ status }: { status: EInvoiceStatusRead }) {
  return <StatusDot domain="invoice" status={EINVOICE_STATUS_BY_API[status]} />;
}

/**
 * Loại hoá đơn; hoá đơn điều chỉnh có chiều (P6, docs 21 §4.4, BR-19) thì kèm thẻ "Điều chỉnh tăng" / "Điều chỉnh giảm" — dòng
 * của điều chỉnh tăng là số dương, hiện đúng như BE gửi.
 */
export function TypeText({
  type,
  adjusted,
  direction,
}: {
  type: EInvoiceTypeRead;
  adjusted?: boolean;
  /** `UNKNOWN` (BE thêm giá trị mới) → không hiện thẻ. */
  direction?: AdjustmentDirection | EInvoiceUnknown | null;
}) {
  const tag = direction && direction !== "UNKNOWN" ? ADJUSTMENT_DIRECTION_LABELS[direction] : null;
  return (
    <span className="text-ink-secondary inline-flex flex-wrap items-center gap-x-1.5">
      {EINVOICE_TYPE_LABELS[type]}
      {adjusted ? " · có điều chỉnh" : ""}
      {tag && (
        <span className="border-border-default text-ink-primary rounded-[var(--r-sm)] border px-1.5 text-xs font-medium">
          {tag}
        </span>
      )}
    </span>
  );
}

/** Bên mua: tên trên hai dòng là cùng, mã số thuế ngay dưới. */
export function BuyerCell({ name, taxCode }: { name?: string | null; taxCode?: string | null }) {
  return (
    <div className="min-w-0" title={name ?? undefined}>
      <div className={`${CELL.name} line-clamp-2`}>{name ?? EMPTY}</div>
      {taxCode && <div className={CELL.sub}>{taxCode}</div>}
    </div>
  );
}

/** Nhãn "Lập trễ N ngày" (WF-05 Q-10) — hoá đơn phát hành sau ngày giao. */
export function LateBadge({ label }: { label: string }) {
  return (
    <span className="border-warning/40 bg-warning/10 text-ink-primary rounded-[var(--r-sm)] border px-1.5 py-0.5 text-xs font-medium whitespace-nowrap">
      {label}
    </span>
  );
}

export function CodeLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className={`text-accent-text font-medium hover:underline ${MONO}`}
      onClick={(event) => event.stopPropagation()}
    >
      {children}
    </Link>
  );
}

export function InfoRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="contents">
      <dt className={FACT_LABEL_CLASS}>{label}</dt>
      <dd className={`${FACT_VALUE_CLASS} min-w-0`}>{children}</dd>
    </div>
  );
}
