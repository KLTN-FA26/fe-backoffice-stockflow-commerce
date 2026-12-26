import {
  ADMIN_ROUTES,
  ORDER_FINANCE_LABELS,
  ORDER_NEXT_STEP_STRIP_LABELS,
  QUOTE_PERMISSIONS,
} from "@/constants";
import { ORDER_PROFILE_LABELS as L } from "@/constants/labels-order-profile";
import { formatMoney, formatPhone } from "@/lib/format";
import { PermittedLink } from "@/components/backoffice/PermittedLink";
import { EmailText } from "@/components/shared/EmailText";
import { FACT_CODE_CLASS } from "@/components/shared/fact-classes";

import { shippingWarehouseOf } from "../flow-selectors";
import { SectionLink } from "./SectionLink";

import type { ReactNode } from "react";
import type { Order } from "../types";

export interface ProfileCell {
  label: string;
  value: ReactNode;
}

/** The second line of a cell: what qualifies the value above it. */
export const NOTE = "text-ink-secondary block text-xs font-normal";

/** The order's value, under the name it has on the quote, the contract and the invoices; not for who sees no prices. */
export function totalCell({
  totalAmount,
  effectiveTotal,
  currency,
}: Pick<Order, "totalAmount" | "effectiveTotal" | "currency">): ProfileCell | null {
  if (totalAmount === null) return null;
  return {
    label: ORDER_FINANCE_LABELS.total,
    value: (
      <>
        {formatMoney(totalAmount, currency)}
        {effectiveTotal !== null && effectiveTotal !== totalAmount && (
          <span className={NOTE}>{L.closedOut(formatMoney(effectiveTotal, currency))}</span>
        )}
      </>
    ),
  };
}

/** L1: the warehouse chosen for the order, by the name and code the order carries; its id is never shown. */
export function warehouseCell(order: Order): ProfileCell {
  const { id, name, code } = shippingWarehouseOf(order);
  return {
    label: L.warehouse,
    value: id ? (
      <>
        {name ?? code ?? L.warehouseChosen}
        {name && code && <span className={`${NOTE} ${FACT_CODE_CLASS}`}>{code}</span>}
      </>
    ) : (
      L.warehouseNone
    ),
  };
}

/** Who takes the goods, how to reach them. */
export function recipientCell({
  recipientName,
  recipientPhone,
  contactEmail,
}: Pick<Order, "recipientName" | "recipientPhone" | "contactEmail">): ProfileCell {
  return {
    label: L.recipient,
    value: (
      <>
        {recipientName || L.empty}
        {recipientPhone && (
          <span className="whitespace-nowrap"> · {formatPhone(recipientPhone)}</span>
        )}
        {contactEmail && <EmailText email={contactEmail} className={NOTE} />}
      </>
    ),
  };
}

/** BO-UX-25: the quote the order came from, to compare the agreed price (R5-7). */
export function quoteCell({
  sourceQuoteId,
  sourceQuoteNumber,
}: Pick<Order, "sourceQuoteId" | "sourceQuoteNumber">): ProfileCell | null {
  if (!sourceQuoteId) return null;
  return {
    label: L.quote,
    value: (
      <PermittedLink
        permission={QUOTE_PERMISSIONS.viewPage}
        href={ADMIN_ROUTES.quotes.detail(sourceQuoteId)}
        className="text-accent-text hover:underline"
      >
        {sourceQuoteNumber ? (
          <span className={FACT_CODE_CLASS}>{sourceQuoteNumber}</span>
        ) : (
          L.openQuote
        )}
      </PermittedLink>
    ),
  };
}

export function contractCell(contractNumber: string | null): ProfileCell | null {
  if (!contractNumber) return null;
  return {
    label: L.contract,
    value: (
      <SectionLink href={ORDER_NEXT_STEP_STRIP_LABELS.contract.anchor}>
        <span className={FACT_CODE_CLASS}>{contractNumber}</span>
      </SectionLink>
    ),
  };
}
