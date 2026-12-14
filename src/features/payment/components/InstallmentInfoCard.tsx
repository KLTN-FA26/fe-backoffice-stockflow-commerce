"use client";

import { FileText } from "lucide-react";

import { ADMIN_ROUTES } from "@/constants";
import { PAYMENT_LABELS, PAYMENT_LIST_LABELS } from "@/constants/labels-payment";
import { INSTALLMENT_SPLIT_LABELS } from "@/constants/labels-payment-credit";
import { formatDateTime } from "@/lib/format/date";
import { CustomerName } from "@/components/backoffice/CustomerName";
import { DetailSection } from "@/components/shared/DetailSection";

import { dueBasisLabel, remainderNoDueLabel, splitChip, splitHint } from "../installment-split";
import { deliveryBatchLabel, installmentMilestoneLabel, installmentTitle } from "../selectors";

import { CodeLink, DateCell, HandoverGateBadge, InfoRow, MoneyCell } from "./primitives";

import type { Installment } from "../types";

const L = PAYMENT_LABELS.detail;
const C = PAYMENT_LABELS.columns;
const EMPTY = PAYMENT_LABELS.empty;

/**
 * "Thông tin chung" của một đợt thanh toán (cột trái của trang chi tiết hai cột — BO-UX-2): tên đợt, mốc, đợt giao gắn
 * kèm, tiền, hạn trả, nội dung chuyển khoản (docs 15 §4.1, §5.1). Trạng thái và thao tác nằm ở thẻ bên phải.
 */
export function InstallmentInfoCard({ installment: i }: { installment: Installment }) {
  return (
    <DetailSection title={PAYMENT_LIST_LABELS.generalTitle} icon={FileText}>
      <dl className="grid grid-cols-[minmax(140px,auto)_1fr] gap-x-4 gap-y-2 text-[0.8125rem]">
        <InfoRow label={C.installment}>
          <span className="text-ink-primary font-medium">{installmentTitle(i)}</span>
        </InfoRow>
        <InfoRow label={C.contract}>{i.contractNumber}</InfoRow>
        <InfoRow label={C.order}>
          <CodeLink href={ADMIN_ROUTES.orders.detail(i.orderId)}>{i.orderNumber}</CodeLink>
        </InfoRow>
        <InfoRow label={C.customer}>
          <CustomerName id={i.customerId} name={i.customerName} code={i.customerCode} />
        </InfoRow>
        <InfoRow label={C.milestone}>{installmentMilestoneLabel(i)}</InfoRow>
        {splitChip(i) && (
          <InfoRow label={INSTALLMENT_SPLIT_LABELS.splitLabel}>
            <span className="text-ink-primary">{splitChip(i)}</span>
            <span className="text-ink-tertiary block text-xs">{splitHint(i)}</span>
          </InfoRow>
        )}
        <InfoRow label={C.deliveryBatch}>
          {deliveryBatchLabel(i)}
          <HandoverGateBadge installment={i} />
        </InfoRow>
        <InfoRow label={C.amount}>
          <MoneyCell amount={i.amount} currency={i.currency} />
        </InfoRow>
        {i.reducedAmount > 0 && (
          <InfoRow label={C.reduced}>
            <MoneyCell amount={i.reducedAmount} currency={i.currency} />
          </InfoRow>
        )}
        <InfoRow label={C.paid}>
          <MoneyCell amount={i.paidAmount} currency={i.currency} />
        </InfoRow>
        <InfoRow label={C.outstanding}>
          <MoneyCell amount={i.outstanding} currency={i.currency} />
        </InfoRow>
        <InfoRow label={C.dueDate}>
          {i.dueDate ? (
            <DateCell iso={i.dueDate} />
          ) : (
            (remainderNoDueLabel(i) ?? PAYMENT_LABELS.installments.noDueDate)
          )}
          {dueBasisLabel(i) && (
            <span className="text-ink-tertiary block text-xs">{dueBasisLabel(i)}</span>
          )}
        </InfoRow>
        {i.dueDays != null && <InfoRow label={L.dueDays}>{i.dueDays}</InfoRow>}
        <InfoRow label={L.transferReference}>
          <span className="font-mono">{i.transferReference}</span>
        </InfoRow>
        <InfoRow label={L.reachedAt}>{i.reachedAt ? formatDateTime(i.reachedAt) : EMPTY}</InfoRow>
        {i.paidAt && <InfoRow label={L.paidAt}>{formatDateTime(i.paidAt)}</InfoRow>}
        {i.cancelledAt && <InfoRow label={L.cancelledAt}>{formatDateTime(i.cancelledAt)}</InfoRow>}
      </dl>
    </DetailSection>
  );
}
