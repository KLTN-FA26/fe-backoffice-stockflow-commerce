"use client";

import { Truck } from "lucide-react";

import { QUOTE_SHIPPING_ESTIMATE_PERMISSIONS } from "@/constants/permissions";
import {
  QUOTE_SHIPPING_BUDGET_LABELS as B,
  QUOTE_SHIPPING_LABELS as L,
} from "@/constants/labels-quote-shipping";
import { useCan } from "@/lib/auth";
import { formatDateTime } from "@/lib/format/date";
import { shippingBudgetErrorMessage } from "@/features/quote/shipping-budget-request";
import { Card } from "@/components/shared/Card";
import { Notice } from "@/components/shared/Notice";

import { BudgetBatchTable } from "./BudgetBatchTable";
import { BudgetRunButton } from "./BudgetRunButton";
import { BudgetSummary } from "./BudgetSummary";
import { ShippingTotalsSummary } from "./ShippingTotalsSummary";
import { SurchargeEditor } from "./SurchargeEditor";

import type { UseFormReturn } from "react-hook-form";
import type { QuoteFormValues } from "@/features/quote/types";
import type { QuoteShippingBudgetState } from "./useQuoteShippingBudget";

/**
 * "Phí vận chuyển" of the quote form (VC-1 … VC-5, HOP-DONG-API shipping-fee-2026-12-01 §5.1): "Ước tính ngân sách" plans
 * every delivery batch and prices it (Ahamove or the rental catalogue, the source and why shown per batch), then the
 * budget with its contingency and a suggested surcharge per line; Sales set the surcharges, the fee follows. The estimate
 * part needs `sales-quote-shipping-estimates:CREATE` (UI-only — Backend phải re-check); the surcharges are part of the
 * quote and stay editable without it. A result that no longer describes the form is marked stale, not hidden. Internal:
 * the customer only ever sees the one fee line.
 */
export function QuoteShippingBudgetBox({
  form,
  budget,
  isNewQuote,
}: {
  form: UseFormReturn<QuoteFormValues>;
  budget: QuoteShippingBudgetState;
  isNewQuote: boolean;
}) {
  const canEstimate = useCan(QUOTE_SHIPPING_ESTIMATE_PERMISSIONS.create);
  const result = budget.result;
  return (
    <Card className="space-y-3">
      <section aria-labelledby="quote-shipping-budget-title" className="space-y-3">
        <h2
          id="quote-shipping-budget-title"
          className="text-ink-primary flex items-center gap-2 text-sm font-semibold"
        >
          <Truck className="size-3.5" aria-hidden="true" /> {L.title}
        </h2>
        {canEstimate && (
          <>
            <BudgetRunButton
              pending={budget.pending}
              disabled={!budget.request.input}
              blocker={budget.blocker}
              onClick={budget.run}
            />
            {budget.error && (
              <Notice tone="danger" live>
                {shippingBudgetErrorMessage(budget.error)}
              </Notice>
            )}
            {budget.savedStale && <Notice tone="warning">{B.savedStale}</Notice>}
            {result && (
              <div className="space-y-2">
                {!budget.current && (
                  <Notice tone="warning" live>
                    {B.stale}
                  </Notice>
                )}
                {isNewQuote && <Notice tone="info">{B.unsavedQuote}</Notice>}
                <p className="text-ink-tertiary text-xs">
                  {B.computed(formatDateTime(result.computedAt), result.computedByName ?? "—")}
                </p>
                <ShippingTotalsSummary totals={result.totals} />
                <BudgetSummary figures={result} />
                <BudgetBatchTable batches={result.batches} />
              </div>
            )}
          </>
        )}
        <SurchargeEditor
          form={form}
          budget={budget.current ? result : null}
          onUseSuggestions={budget.applySuggestions}
        />
        <p className="text-ink-tertiary text-xs">{L.note}</p>
      </section>
    </Card>
  );
}
