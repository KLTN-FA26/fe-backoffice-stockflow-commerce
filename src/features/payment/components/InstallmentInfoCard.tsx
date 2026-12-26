"use client";

import { ADMIN_ROUTES, ORDER_PERMISSIONS } from "@/constants";
import { PAYMENT_LABELS, PAYMENT_LIST_LABELS } from "@/constants/labels-payment";
import { INSTALLMENT_SPLIT_LABELS } from "@/constants/labels-payment-credit";
import { formatDate, formatDateTime } from "@/lib/format/date";
import { CustomerName } from "@/components/backoffice/CustomerName";
import { FACT_CODE_CLASS } from "@/components/shared/fact-classes";
import { ProfileFact, ProfileFrame, rowFillSpans } from "@/components/shared/ObjectPage";

import { dueBasisLabel, remainderNoDueLabel, splitChip, splitHint } from "../installment-split";
import { deliveryBatchLabel, installmentMilestoneLabel } from "../selectors";

import { CodeLink, HandoverGateBadge, MoneyFact } from "./primitives";

import type { ReactNode } from "react";
import type { Installment } from "../types";

const L = PAYMENT_LABELS.detail;
const C = PAYMENT_LABELS.columns;

/**
 * Khung hồ sơ của một đợt thanh toán: đơn, khách, mốc, đợt giao gắn kèm, tiền, hạn trả, nội dung chuyển khoản (docs 15
 * §4.1, §5.1). Số hợp đồng, tên đợt và trạng thái ở đầu trang. Ô không có giá trị thì bỏ.
 */
export function InstallmentInfoCard({ installment: i }: { installment: Installment }) {
  const split = splitChip(i);
  const basis = dueBasisLabel(i);
  const facts: [string, ReactNode][] = [
    [
      C.order,
      <CodeLink
        key="order"
        fact
        href={ADMIN_ROUTES.orders.payment(i.orderId)}
        permission={ORDER_PERMISSIONS.viewPage}
      >
        {i.orderNumber}
      </CodeLink>,
    ],
    [
      C.customer,
      <CustomerName key="customer" id={i.customerId} name={i.customerName} code={i.customerCode} />,
    ],
    [C.milestone, installmentMilestoneLabel(i)],
    [
      INSTALLMENT_SPLIT_LABELS.splitLabel,
      split && (
        <>
          {split}
          <span className="text-ink-tertiary block text-xs font-normal">{splitHint(i)}</span>
        </>
      ),
    ],
    [
      C.deliveryBatch,
      <span key="batch" className="flex flex-wrap items-center gap-x-2">
        {deliveryBatchLabel(i)}
        <HandoverGateBadge installment={i} />
      </span>,
    ],
    [C.amount, <MoneyFact key="amount" amount={i.amount} currency={i.currency} />],
    [
      C.reduced,
      i.reducedAmount > 0 && <MoneyFact amount={i.reducedAmount} currency={i.currency} />,
    ],
    [C.paid, <MoneyFact key="paid" amount={i.paidAmount} currency={i.currency} />],
    [C.outstanding, <MoneyFact key="outstanding" amount={i.outstanding} currency={i.currency} />],
    [
      C.dueDate,
      <span key="due">
        {i.dueDate
          ? formatDate(i.dueDate)
          : (remainderNoDueLabel(i) ?? PAYMENT_LABELS.installments.noDueDate)}
        {basis && <span className="text-ink-tertiary block text-xs font-normal">{basis}</span>}
      </span>,
    ],
    [L.dueDays, i.dueDays != null && String(i.dueDays)],
    [
      L.transferReference,
      <span key="reference" className={FACT_CODE_CLASS}>
        {i.transferReference}
      </span>,
    ],
    [L.reachedAt, i.reachedAt && formatDateTime(i.reachedAt)],
    [L.paidAt, i.paidAt && formatDateTime(i.paidAt)],
    [L.cancelledAt, i.cancelledAt && formatDateTime(i.cancelledAt)],
  ];
  const shown = facts.filter(([, value]) => value);
  const spans = rowFillSpans(shown.length);
  return (
    <ProfileFrame label={PAYMENT_LIST_LABELS.generalTitle}>
      {shown.map(([label, value], index) => (
        <ProfileFact key={label} label={label} span={spans[index]}>
          {value}
        </ProfileFact>
      ))}
    </ProfileFrame>
  );
}
