/**
 * Shipping budget of a quote — API layer (HOP-DONG-API shipping-fee-2026-12-01 §3.3). Staff only, never shown to the
 * customer:
 * - Q3 `POST /quote-shipping-estimates/budget` (`sales-quote-shipping-estimates:CREATE`): plans each delivery batch and
 *   prices it (Ahamove or the rental catalogue), then the budget and the suggested surcharges; with `quoteId` the BE
 *   keeps it as the quote's newest estimate — what a send must match (§1.8).
 * - Q4 `GET /quotes/{quoteId}/shipping-estimates` (`…:READ`): the newest budget + the snapshots taken at each send.
 * `/totals` and `/vehicles` (HOP-DONG-API-2) are no longer called: the budget answers both.
 */

import { api } from "@/lib/api/client";

import {
  quoteShippingBudgetInputSchema,
  quoteShippingBudgetSchema,
  quoteShippingEstimatesSchema,
} from "./shipping-budget-schemas";

import type {
  QuoteShippingBudget,
  QuoteShippingBudgetInput,
  QuoteShippingEstimates,
} from "./types";

export async function estimateShippingBudget(
  input: QuoteShippingBudgetInput,
): Promise<QuoteShippingBudget> {
  const { data } = await api.post<unknown>(
    "/quote-shipping-estimates/budget",
    quoteShippingBudgetInputSchema.parse(input),
  );
  return quoteShippingBudgetSchema.parse(data);
}

export async function getQuoteShippingEstimates(
  quoteId: string,
  signal?: AbortSignal,
): Promise<QuoteShippingEstimates> {
  const { data } = await api.get<unknown>(
    `/quotes/${encodeURIComponent(quoteId)}/shipping-estimates`,
    { signal },
  );
  return quoteShippingEstimatesSchema.parse(data);
}
