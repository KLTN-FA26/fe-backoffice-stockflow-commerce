"use client";

import { useState } from "react";
import { useWatch } from "react-hook-form";

import { toQuoteFormValues } from "@/features/quote/form-body";
import {
  budgetBlockerMessage,
  budgetRequest,
  budgetRequestKey,
} from "@/features/quote/shipping-budget-request";
import { useEstimateShippingBudget } from "@/features/quote/shipping-estimate-queries";

import type { UseFormReturn } from "react-hook-form";
import type { Quote, QuoteFormValues, QuoteShippingBudget } from "@/features/quote/types";

const DIRTY = { shouldDirty: true, shouldValidate: true } as const;

/**
 * The budget run of the quote form (HOP-DONG-API shipping-fee-2026-12-01 §1.3–§1.5, §1.8), shared by the budget box and
 * the readiness list of the summary panel:
 * - the request for the form as it stands, what keeps it off, and whether the last result still describes the form
 *   (the same lines, batches, address, warehouse — surcharges, prices and validity do not move the trucks);
 * - a run prefills the surcharges still empty with the suggestion (VC-3); "Dùng gợi ý" overwrites them all;
 * - `estimateReady`: a send will find an estimate matching the offer — a current run (one made before the quote existed
 *   is stored on it by `storeFor` at the save), or the quote's saved estimate when the form still holds what was saved.
 */
export function useQuoteShippingBudget(form: UseFormReturn<QuoteFormValues>, quote?: Quote) {
  const [
    lines,
    plannedDeliveryBatches,
    deliveryAddressId,
    deliveryProvinceCode,
    originWarehouseId,
    customerId,
  ] = useWatch({
    control: form.control,
    name: [
      "lines",
      "plannedDeliveryBatches",
      "deliveryAddressId",
      "deliveryProvinceCode",
      "originWarehouseId",
      "customerId",
    ],
  });
  const context = { quoteId: quote?.id, customerId: customerId || undefined };
  const request = budgetRequest(
    { lines, plannedDeliveryBatches, deliveryAddressId, deliveryProvinceCode, originWarehouseId },
    context,
  );
  const key = budgetRequestKey(request.input);
  const estimate = useEstimateShippingBudget();
  const [ranKey, setRanKey] = useState<string | null>(null);
  const result = estimate.isPending ? null : (estimate.data ?? null);
  const current = result !== null && ranKey === key;
  const savedKey = quote
    ? budgetRequestKey(budgetRequest(toQuoteFormValues(quote), context).input)
    : null;
  const savedMatches = !!quote?.freight?.matchesOffer && savedKey === key;

  /** Puts each line's suggestion into its surcharge; `onlyEmpty` keeps what Sales already typed. */
  const fillSuggestions = (budget: QuoteShippingBudget, onlyEmpty: boolean) => {
    const bySku = new Map(budget.lines.map((line) => [line.sku, line.suggestedSurchargePerCarton]));
    form.getValues("lines").forEach((line, index) => {
      const suggested = bySku.get(line.sku.trim().toUpperCase());
      if (suggested == null) return;
      if (onlyEmpty && (line.shippingSurchargePerCarton ?? "") !== "") return;
      form.setValue(`lines.${index}.shippingSurchargePerCarton`, String(suggested), DIRTY);
    });
  };
  /**
   * After a save: a run made before the quote existed (no `quoteId`, so not stored) is run again on the saved quote when
   * the form still holds what it ran on — the carrier's answer is cached for 3 minutes, so Sales do not wait twice. A
   * changed form keeps the "estimate again" prompt instead. Failure is quiet: the detail card offers the run.
   */
  const storeFor = async (quoteId: string) => {
    if (!result || !current || !request.input || result.quoteId === quoteId) return;
    await estimate.mutateAsync({ ...request.input, quoteId }).catch(() => undefined);
  };
  const run = () => {
    if (!request.input) return;
    setRanKey(key);
    estimate.mutate(request.input, { onSuccess: (budget) => fillSuggestions(budget, true) });
  };

  return {
    request,
    blocker: budgetBlockerMessage(request),
    run,
    storeFor,
    pending: estimate.isPending,
    error: estimate.isError ? estimate.error : null,
    result,
    current,
    /** The quote's saved estimate no longer matches the saved offer (shown until a run replaces it). */
    savedStale: !!quote?.freight && !quote.freight.matchesOffer && result === null,
    estimateReady: current || (savedMatches && result === null),
    applySuggestions: () => {
      if (result) fillSuggestions(result, false);
    },
  };
}

export type QuoteShippingBudgetState = ReturnType<typeof useQuoteShippingBudget>;
