"use client";

import { useState } from "react";
import { useWatch } from "react-hook-form";

import { toQuoteFormValues } from "@/features/quote/form-body";
import { lineSuggestion } from "@/features/quote/pricing-selectors";
import {
  budgetBlockerMessage,
  budgetRequest,
  budgetRequestKey,
  isBandFieldError,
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
 * - a run prefills the surcharges still empty with the suggestion (VC-3); "Dùng gợi ý" overwrites them all. The
 *   suggestion is the line's `suggestedSurchargePerCarton` — the shipping fee by DISTANCE shared per carton (pricing
 *   round 2 item 4) — never `budgetSurchargePerCarton` (the vehicle budget's share, profit / loss only);
 * - with no road km, Sales may pick a distance band by hand: the run is made again with `distanceBandCode` (kept for the
 *   next runs, not part of what the offer is — the trucks do not move);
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
  const [bandCode, setBandCode] = useState<string | null>(null);
  const withBand = (band: string | null) =>
    request.input && band ? { ...request.input, distanceBandCode: band } : request.input;
  const result = estimate.isPending ? null : (estimate.data ?? null);
  const current = result !== null && ranKey === key;
  const savedKey = quote
    ? budgetRequestKey(budgetRequest(toQuoteFormValues(quote), context).input)
    : null;
  const savedMatches = !!quote?.freight?.matchesOffer && savedKey === key;

  /** Puts each line's suggestion into its surcharge; `onlyEmpty` keeps what Sales already typed. */
  const fillSuggestions = (budget: QuoteShippingBudget, onlyEmpty: boolean) => {
    form.getValues("lines").forEach((line, index) => {
      const suggested = lineSuggestion(budget, line.sku);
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
    const input = withBand(bandCode);
    if (!result || !current || !input || result.quoteId === quoteId) return;
    await estimate.mutateAsync({ ...input, quoteId }).catch(() => undefined);
  };
  const run = (band: string | null = bandCode) => {
    const input = withBand(band);
    if (!input) return;
    setRanKey(key);
    setBandCode(band);
    estimate.mutate(input, {
      onSuccess: (budget) => fillSuggestions(budget, true),
      // Any 400 on the hand band (a road km now, the band needs one, or it left the policy): forget it, the next run
      // asks the km.
      onError: (error) => {
        if (isBandFieldError(error)) setBandCode(null);
      },
    });
  };

  return {
    request,
    blocker: budgetBlockerMessage(request),
    run: () => run(),
    /** The band picked by hand (no road km), or null. */
    bandCode,
    chooseBand: (band: string) => run(band),
    storeFor,
    pending: estimate.isPending,
    error: estimate.isError ? estimate.error : null,
    result,
    current,
    /** The quote's saved estimate no longer matches the saved offer (shown until a run replaces it). */
    savedStale: !!quote?.freight && !savedMatches && result === null,
    // BE nhận mọi ước tính đã lưu có cùng dấu vân tay: form trở về đúng báo giá đã lưu (ước tính khớp) thì vẫn gửi được,
    // dù vừa chạy thử một ước tính cho số liệu khác.
    estimateReady: current || savedMatches,
    /**
     * Pricing round 2 item 5: the current run names SKUs without carton measures (status INCOMPLETE) — the send waits
     * until they are measured and the estimate is run again. ASSUMPTION: the BE send does not refuse this itself.
     */
    unmeasuredSkus: current ? (result?.distanceShippingFee?.unmeasuredSkus ?? []) : [],
    applySuggestions: () => {
      if (result) fillSuggestions(result, false);
    },
  };
}

export type QuoteShippingBudgetState = ReturnType<typeof useQuoteShippingBudget>;
