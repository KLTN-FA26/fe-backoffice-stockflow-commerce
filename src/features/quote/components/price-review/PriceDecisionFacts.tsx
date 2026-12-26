"use client";

import { QUOTE_PRICE_REVIEW_LABELS } from "@/constants";

import { formatMoney } from "@/lib/format/money";

import { displayTotals } from "@/features/quote/selectors";

import { CustomerName } from "@/components/backoffice/CustomerName";
import { ConfirmFacts } from "@/components/shared/ConfirmDetails";

import type { Quote } from "@/features/quote/types";

const F = QUOTE_PRICE_REVIEW_LABELS.facts;

/**
 * Whose quote and how much, at the top of the approve and reject dialogs: approving sends the quote to the customer at
 * once, so this is the last place to notice the wrong one.
 */
export function PriceDecisionFacts({ quote }: { quote: Quote }) {
  const total = displayTotals(quote)?.total;
  return (
    <ConfirmFacts
      facts={[
        [
          F.customer,
          <CustomerName
            key="customer"
            id={quote.customerId}
            name={quote.customerName}
            code={quote.customerCode}
            link={false}
          />,
        ],
        [F.total, total == null ? null : formatMoney(total, "VND")],
      ]}
    />
  );
}
