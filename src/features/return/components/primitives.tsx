"use client";

import Link from "next/link";

import { RETURN_LABELS, RETURN_RECEIPT_LABELS } from "@/constants/labels-return";
import { RETURN_RECEIPT_STATUS_BY_API, RETURN_STATUS_BY_API } from "@/constants/returns";
import { formatMoney } from "@/lib/format";
import { formatDate, formatDateTime } from "@/lib/format/date";
import {
  FACT_CODE_CLASS,
  FACT_LABEL_CLASS,
  FACT_VALUE_CLASS,
} from "@/components/shared/fact-classes";
import { StatusDot } from "@/components/shared/StatusDot";

import type { ReactNode } from "react";
import type { ReturnReadStatus, ReturnReceiptReadStatus } from "@/constants/returns";
import type { LoadErrorCopy } from "@/components/backoffice/LoadErrorState";

/** Số / mã: mono, tabular — cột số căn phải (data-table-mode-a). */
export const MONO = "font-[family-name:var(--font-mono)] text-[0.8125rem] tabular-nums";
export const EMPTY = "—";

export const RETURN_COPY: LoadErrorCopy = {
  pageTitle: RETURN_LABELS.pageTitle,
  notFoundTitle: RETURN_LABELS.notFoundTitle,
  notFoundDescription: RETURN_LABELS.notFoundDescription,
  forbiddenDescription: RETURN_LABELS.forbiddenDescription,
  noReadDescription: RETURN_LABELS.noReadDescription,
};

export const RETURN_RECEIPT_COPY: LoadErrorCopy = {
  pageTitle: RETURN_RECEIPT_LABELS.pageTitle,
  notFoundTitle: RETURN_RECEIPT_LABELS.notFoundTitle,
  notFoundDescription: RETURN_RECEIPT_LABELS.notFoundDescription,
  forbiddenDescription: RETURN_RECEIPT_LABELS.forbiddenDescription,
  noReadDescription: RETURN_RECEIPT_LABELS.noReadDescription,
};

/** Trạng thái lạ (UNKNOWN) hiện "Không rõ" (status-map), không làm hỏng màn (WF-05 BO-11). */
export function ReturnStatusDot({ status }: { status: ReturnReadStatus }) {
  return <StatusDot domain="rma" status={RETURN_STATUS_BY_API[status]} />;
}

export function ReturnReceiptStatusDot({ status }: { status: ReturnReceiptReadStatus }) {
  return <StatusDot domain="receipt" status={RETURN_RECEIPT_STATUS_BY_API[status]} />;
}

export function Money({
  amount,
  currency,
}: {
  amount: number | null | undefined;
  currency: string;
}) {
  return (
    <span className={`${MONO} font-medium`}>
      {amount == null ? EMPTY : formatMoney(amount, currency)}
    </span>
  );
}

/** Số tiền trong ô thông tin (`InfoRow`): theo chữ của ô, không phông mã như ô bảng. */
export function MoneyFact({
  amount,
  currency,
}: {
  amount: number | null | undefined;
  currency: string;
}) {
  return (
    <span className="whitespace-nowrap">
      {amount == null ? EMPTY : formatMoney(amount, currency)}
    </span>
  );
}

export function When({
  iso,
  withTime = true,
  fact = false,
}: {
  iso: string | null | undefined;
  withTime?: boolean;
  /** Đứng trong khung thông tin: theo màu, độ đậm của giá trị ở khung đó thay vì xám như ô bảng. */
  fact?: boolean;
}) {
  return (
    <span className={fact ? "tabular-nums" : "text-ink-secondary tabular-nums"}>
      {iso ? (withTime ? formatDateTime(iso) : formatDate(iso)) : EMPTY}
    </span>
  );
}

export function CodeLink({
  href,
  fact = false,
  children,
}: {
  href: string;
  /** Đứng trong ô thông tin: theo cỡ chữ của ô, không phải 13px của ô bảng. */
  fact?: boolean;
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      className={`text-accent-text font-medium hover:underline ${fact ? FACT_CODE_CLASS : MONO}`}
      onClick={(event) => event.stopPropagation()}
    >
      {children}
    </Link>
  );
}

/** Link bằng chữ ("Mở đơn"), không phải mã: phông nội dung. */
export function TextLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="text-accent-text font-medium hover:underline"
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

export function InfoList({ children }: { children: ReactNode }) {
  return (
    <dl className="grid grid-cols-[minmax(150px,auto)_1fr] gap-x-4 gap-y-2 text-[0.8125rem]">
      {children}
    </dl>
  );
}
