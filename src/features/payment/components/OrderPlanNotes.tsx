"use client";

import { FEE_BEARER_LABELS } from "@/constants";
import { PAYMENT_LABELS } from "@/constants/labels-payment";
import {
  PAYMENT_RECEIPT_PERMISSIONS,
  PAYMENT_ROUTES,
  RECEIVABLES_REPORT_PERMISSIONS,
} from "@/constants/payment";
import { PermittedLink } from "@/components/backoffice/PermittedLink";

import { installmentTotals } from "../installment-reduced";

import { MoneyFact } from "./primitives";

import type { ReactNode } from "react";
import type { Installment, OrderInstallments } from "../types";

const L = PAYMENT_LABELS.order;

/** From this order's money to the receipts behind it, and to everything else its customer owes. */
export function OrderMoneyLinks({ plan }: { plan: OrderInstallments }) {
  const customerId = plan.installments[0]?.customerId;
  return (
    <span className="flex flex-wrap gap-x-4 gap-y-1 text-[0.8125rem]">
      {plan.paid > 0 && (
        <PermittedLink
          permission={PAYMENT_RECEIPT_PERMISSIONS.viewPage}
          href={PAYMENT_ROUTES.receipts.ofOrder(plan.orderNumber)}
          className="text-accent-text hover:underline"
          fallback={null}
        >
          {L.receipts}
        </PermittedLink>
      )}
      {customerId && (
        <PermittedLink
          permission={RECEIVABLES_REPORT_PERMISSIONS.viewPage}
          href={PAYMENT_ROUTES.receivablesOf(customerId)}
          className="text-accent-text hover:underline"
          fallback={null}
        >
          {L.customerDebt}
        </PermittedLink>
      )}
    </span>
  );
}

/** An installment whose delivery has not happened yet: the order still has goods to hand over. */
const waitsForDelivery = (row: Installment) =>
  row.milestone === "AFTER_DELIVERY" && row.status === "NOT_DUE";

/** What the table alone does not say: what must come in before the goods leave, what the company bears, a dead plan. */
export function OrderPlanNote({ plan }: { plan: OrderInstallments }) {
  const money = (amount: number) => <MoneyFact amount={amount} currency={plan.currency} />;
  const allCancelled = installmentTotals(plan) === null;
  const notes: (readonly [string, ReactNode])[] = [];
  if (allCancelled) {
    notes.push([L.noPaymentStatus, null]);
    if (plan.paid > 0) notes.push([L.paidWhenCancelled, money(plan.paid)]);
  } else if (plan.dueBeforeHandover > 0) {
    notes.push([L.dueBeforeHandover, money(plan.dueBeforeHandover)]);
  } else if (plan.installments.some(waitsForDelivery)) {
    // Goods still have to leave and nothing holds them (15 BR-08): whoever loads the truck needs that said
    notes.push([L.nothingBeforeHandover, null]);
  }
  if ((plan.feeBorneByCompany ?? 0) > 0)
    notes.push([FEE_BEARER_LABELS.borneByCompany, money(plan.feeBorneByCompany ?? 0)]);
  if (notes.length === 0) return null;
  return (
    <span className="flex flex-wrap gap-x-4 gap-y-0.5">
      {notes.map(([label, value]) => (
        <span key={label}>
          {label}
          {value && (
            <>
              {": "}
              <span className="text-ink-primary font-medium tabular-nums">{value}</span>
            </>
          )}
        </span>
      ))}
    </span>
  );
}
