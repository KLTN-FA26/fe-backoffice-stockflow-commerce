"use client";

import Link from "next/link";
import { AlertTriangle } from "lucide-react";

import { BANK_TRANSACTION_LABELS } from "@/constants/bank-transaction";
import { PAYMENT_LABELS, REFUND_STATUS_LABELS } from "@/constants/labels-payment";
import { OFFSET_RECEIPT_LABELS } from "@/constants/labels-payment-credit";
import {
  INSTALLMENT_DISPLAY_STATUS_BY_API,
  ORDER_PAYMENT_STATUS_BY_API,
  RECEIPT_STATUS_BY_API,
} from "@/constants/payment";
import { formatMoney } from "@/lib/format";
import { formatDate } from "@/lib/format/date";
import { PermittedLink } from "@/components/backoffice/PermittedLink";
import {
  FACT_CODE_CLASS,
  FACT_LABEL_CLASS,
  FACT_VALUE_CLASS,
} from "@/components/shared/fact-classes";
import { StatusDot } from "@/components/shared/StatusDot";

import { displaySeq, dueBasisLabel, splitChip, splitHint } from "../installment-split";
import {
  blocksHandover,
  handoverGrantedUnpaid,
  installmentName,
  isFeeInstallment,
} from "../selectors";

import { MONO } from "./copy";

import type { ReactNode } from "react";
import type { PermissionCode } from "@/lib/auth";
import type {
  InstallmentDisplayStatus,
  OrderPaymentReadStatus,
  ReceiptReadStatus,
  RefundReadStatus,
} from "@/constants/payment";
import type { Installment } from "../types";

const EMPTY = PAYMENT_LABELS.empty;
const GRANTED_CHIP =
  "text-ink-primary inline-flex items-center rounded-[var(--r-sm)] bg-[color-mix(in_srgb,var(--warning)_16%,transparent)] px-1.5 py-0.5 text-xs font-medium whitespace-nowrap";

/**
 * Cổng bàn giao của đợt (docs 15 BR-08, K5): "Đang chặn bàn giao" khi đợt trước giao còn nợ; đợt giao đã được Sale cho
 * giao trước (`handoverGrantId`) thì chip "Giao trước · chưa thu" thay vào — tiền vẫn nợ, chỉ cổng đã mở.
 */
export function HandoverGateBadge({ installment }: { installment: Installment }) {
  if (handoverGrantedUnpaid(installment))
    return <span className={GRANTED_CHIP}>{PAYMENT_LABELS.installments.handoverGranted}</span>;
  if (!blocksHandover(installment)) return null;
  // BO-UX-1: chữ màu ink, tông cảnh báo ở icon
  return (
    <span className="text-ink-primary inline-flex items-center gap-1 text-xs">
      <AlertTriangle className="text-dot-warning size-3.5" aria-hidden="true" />
      {PAYMENT_LABELS.installments.handoverBlocked}
    </span>
  );
}

/** P8: phiếu thu đối trừ khoản trừ (`kind = OFFSET`) — không có mã sao kê, không qua ngân hàng (docs 15 §4.2 bước 6c). */
export function OffsetReceiptBadge() {
  return (
    <span
      title={OFFSET_RECEIPT_LABELS.description}
      className="border-border-default bg-bg-subtle text-ink-secondary inline-flex items-center rounded-(--r-sm) border px-1.5 py-px text-[0.6875rem] font-medium"
    >
      {OFFSET_RECEIPT_LABELS.chip}
    </span>
  );
}

/** Nhãn "Tự động" cho phiếu thu hệ thống lập từ chuyển khoản SePay (`isAutomaticReceipt`). */
export function AutomaticReceiptBadge() {
  return (
    <span
      title={BANK_TRANSACTION_LABELS.automaticTitle}
      className="border-border-default bg-bg-subtle text-ink-secondary inline-flex items-center rounded-(--r-sm) border px-1.5 py-px text-[0.6875rem] font-medium"
    >
      {BANK_TRANSACTION_LABELS.automatic}
    </span>
  );
}

export function MoneyCell({ amount, currency }: { amount: number; currency: string }) {
  // Số tiền không bao giờ xuống dòng giữa chừng ("3.628.800 ₫" không tách "₫" sang dòng sau)
  return (
    <span className={`${MONO} font-medium whitespace-nowrap`}>{formatMoney(amount, currency)}</span>
  );
}

/** Số tiền trong ô thông tin (`InfoRow`, `ProfileFact`): theo chữ của ô, không phông mã như ô bảng. */
export function MoneyFact({ amount, currency }: { amount: number; currency: string }) {
  return <span className="whitespace-nowrap">{formatMoney(amount, currency)}</span>;
}

export function DateCell({ iso }: { iso: string | null | undefined }) {
  return <span className="text-ink-secondary tabular-nums">{iso ? formatDate(iso) : EMPTY}</span>;
}

/** `label`: a sharper reading of the same status (e.g. "Chờ thu · hạn 18/01" for a DUE installment due later). */
export function InstallmentStatusDot({
  status,
  label,
}: {
  status: InstallmentDisplayStatus;
  label?: string;
}) {
  return (
    <StatusDot domain="payment" status={INSTALLMENT_DISPLAY_STATUS_BY_API[status]} label={label} />
  );
}

export function ReceiptStatusDot({ status }: { status: ReceiptReadStatus }) {
  return <StatusDot domain="payment" status={RECEIPT_STATUS_BY_API[status]} />;
}

export function OrderPaymentStatusDot({ status }: { status: OrderPaymentReadStatus }) {
  return <StatusDot domain="payment" status={ORDER_PAYMENT_STATUS_BY_API[status]} />;
}

const REFUND_TONE: Record<RefundReadStatus, string> = {
  NONE: "bg-neutral",
  PENDING: "bg-warning",
  PARTIALLY_REFUNDED: "bg-warning",
  REFUNDED: "bg-positive",
  UNKNOWN: "bg-neutral",
};

/** Tình trạng hoàn tiền là giá trị suy ra (docs 15 §5.3), không phải union trạng thái → không qua status-map. */
export function RefundStateDot({ status }: { status: RefundReadStatus }) {
  return (
    <span className="text-ink-primary inline-flex items-center gap-2 text-[0.8125rem] font-medium">
      <span aria-hidden="true" className={`size-2.5 rounded-full ${REFUND_TONE[status]}`} />
      {REFUND_STATUS_LABELS[status]}
    </span>
  );
}

const LINK_CLASS = "text-accent-text font-medium hover:underline";
const CODE_LINK_CLASS = `${LINK_CLASS} ${MONO}`;
const CODE_FACT_CLASS = `${LINK_CLASS} ${FACT_CODE_CLASS}`;

/**
 * Mã chứng từ dẫn tới trang chi tiết. Có `permission` (VIEW_PAGE của trang đích, AUTH-8) mà người xem thiếu thì chỉ
 * hiện mã dạng chữ — UI-only, Backend phải re-check.
 */
export function CodeLink({
  href,
  permission,
  fact = false,
  children,
}: {
  href: string;
  permission?: PermissionCode;
  /** Đứng trong ô thông tin: theo cỡ chữ của ô, không phải 13px của ô bảng. */
  fact?: boolean;
  children: ReactNode;
}) {
  if (permission)
    return (
      <PermittedLink
        permission={permission}
        href={href}
        className={fact ? CODE_FACT_CLASS : CODE_LINK_CLASS}
        plainClassName={fact ? FACT_CODE_CLASS : MONO}
        onClick={(event) => event.stopPropagation()}
      >
        {children}
      </PermittedLink>
    );
  return (
    <Link
      href={href}
      className={fact ? CODE_FACT_CLASS : CODE_LINK_CLASS}
      onClick={(event) => event.stopPropagation()}
    >
      {children}
    </Link>
  );
}

/**
 * Đợt trong bảng: "4 — Đặt cọc"; khoản phí (seq 21–40) không mang số đợt — chỉ tên khoản phí (FE-7). P8: đợt tách mang chip
 * "Đợt gốc" / "Phần còn lại của đợt 2" (BR-38) — đợt con hiện số của đợt gốc; đợt đến hạn vì giữ hàng chờ khách có chip
 * riêng (BR-34).
 */
export function InstallmentLabel({ installment: i }: { installment: Installment }) {
  if (isFeeInstallment(i)) return <>{installmentName(i.name)}</>;
  const chip = splitChip(i);
  const basis = dueBasisLabel(i);
  return (
    <>
      <span className={MONO}>{displaySeq(i)}</span> — {installmentName(i.name)}
      {chip && (
        <span title={splitHint(i) ?? undefined} className={SPLIT_CHIP}>
          {chip}
        </span>
      )}
      {basis && <span className={SPLIT_CHIP}>{basis}</span>}
    </>
  );
}

const SPLIT_CHIP =
  "border-border-default bg-bg-subtle text-ink-secondary ml-2 inline-flex items-center rounded-(--r-sm) border px-1.5 py-px text-[0.6875rem] font-medium whitespace-nowrap";

export function InfoRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="contents">
      <dt className={FACT_LABEL_CLASS}>{label}</dt>
      <dd className={`${FACT_VALUE_CLASS} min-w-0`}>{children}</dd>
    </div>
  );
}
