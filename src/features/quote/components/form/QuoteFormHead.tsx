"use client";

import {
  CUSTOMER_CREDIT_PROFILE_PERMISSIONS,
  CUSTOMER_FALLBACK_LABEL,
  CUSTOMER_PERMISSIONS,
} from "@/constants";
import { QUOTE_DOCUMENT_LABELS as D } from "@/constants/labels-quote-document";
import { QUOTE_FORM_LABELS } from "@/constants/labels-quote-form";

import { useCan } from "@/lib/auth";
import { customerCodeLabel } from "@/lib/domain/customer-code";
import { formatMoney } from "@/lib/format/money";
import { useCustomerRef } from "@/lib/references/customer-lookup";

import { useCustomerCreditPosition } from "@/features/quote/queries";

import { DocumentColumn, DocumentHead, DocumentRow } from "@/components/shared/DocumentSheet";
import { FACT_CODE_CLASS } from "@/components/shared/fact-classes";

import { QuoteDeliveryColumn } from "../document/QuoteDeliveryColumn";
import { QuoteSourceRows } from "../document/QuoteSourceRows";
import { QuoteValidityField } from "./QuoteValidityField";

import type { UseFormReturn } from "react-hook-form";
import type { Quote, QuoteFormValues } from "@/features/quote/types";

const C = QUOTE_FORM_LABELS.summary.credit;
const money = (value: number) => formatMoney(value, "VND");

/**
 * The customer as Sales need them while pricing: name, tax code, and what may still be sold on credit (BE
 * `CreditPositionResponse`, `customer-credit-profiles:READ`, UI-only; nothing shows when it cannot be read). Many
 * customers are filed under their tax code: the same number is then said once.
 */
function CustomerColumn({ quote }: { quote: Quote }) {
  const canRead = useCan(CUSTOMER_PERMISSIONS.read);
  const customer = useCustomerRef(quote.customerId, canRead);
  const canReadCredit = useCan(CUSTOMER_CREDIT_PROFILE_PERMISSIONS.read);
  const credit = useCustomerCreditPosition(quote.customerId, canReadCredit).data;
  const taxCode = customer.data?.taxCode;
  // Until the tax code is known the code would show and then give way to the same number under the other name.
  const code = customer.isLoading || quote.customerCode === taxCode ? null : quote.customerCode;
  return (
    <DocumentColumn
      label={D.customer.title}
      note={
        credit?.hasOverdue && (
          <p className="text-warning-ink text-[0.8125rem] leading-5 font-medium">
            {C.overdue(money(credit.overdueAmount ?? 0))}
          </p>
        )
      }
    >
      <DocumentRow label={D.customer.title} strong>
        {customer.data?.fullName ?? quote.customerName ?? CUSTOMER_FALLBACK_LABEL}
      </DocumentRow>
      {taxCode && (
        <DocumentRow label={D.customer.taxCode}>
          <span className={FACT_CODE_CLASS}>{taxCode}</span>
        </DocumentRow>
      )}
      {code && (
        <DocumentRow label={customerCodeLabel(code)}>
          <span className={FACT_CODE_CLASS}>{code}</span>
        </DocumentRow>
      )}
      {credit && credit.creditLimit == null && (
        <DocumentRow label={C.limit}>{C.noCredit}</DocumentRow>
      )}
      {credit && credit.creditLimit != null && (
        <>
          <DocumentRow label={C.limit}>{money(credit.creditLimit)}</DocumentRow>
          <DocumentRow label={C.exposure}>{money(credit.exposure)}</DocumentRow>
          <DocumentRow label={C.available}>{money(credit.availableCredit ?? 0)}</DocumentRow>
        </>
      )}
    </DocumentColumn>
  );
}

/**
 * Head of the quote form: whom it is for, where the goods go, and the quote itself. The customer, the address, the batches
 * and the wanted date are the pricing request's (HOP-DONG-API 2026-12-18 §6.2), read only; Sales set the validity.
 */
export function QuoteFormHead({
  form,
  quote,
}: {
  form: UseFormReturn<QuoteFormValues>;
  quote: Quote;
}) {
  return (
    <DocumentHead label={D.profile}>
      <CustomerColumn quote={quote} />
      <QuoteDeliveryColumn quote={quote} />
      <DocumentColumn label={D.quote.title}>
        <QuoteSourceRows quote={quote} newTab />
        {/* Last, so the read facts of the three columns stand on the same lines. */}
        <QuoteValidityField form={form} />
      </DocumentColumn>
    </DocumentHead>
  );
}
