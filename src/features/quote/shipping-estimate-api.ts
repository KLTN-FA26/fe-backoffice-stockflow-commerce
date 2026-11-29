/**
 * Sales shipping estimate of a quote — API layer (HOP-DONG-API-2 §C5). Staff only, never shown to the customer:
 * - SE1 `POST /quote-shipping-estimates/totals` (`sales-quote-shipping-estimates:CREATE`): cartons, m³, kg at once.
 * - SE2 `POST /quote-shipping-estimates/vehicles` (same code): the load planner per vehicle type, a few seconds; with
 *   `quoteId` the BE stores the run as the quote's latest on-demand estimate.
 * - SE3 `GET /quotes/{quoteId}/shipping-estimates` (`…:READ`): latest on-demand run + the snapshots taken at each send.
 * The client never sends carton sizes: the BE resolves them from the SKUs.
 */

import { api } from "@/lib/api/client";

import {
  quoteShippingEstimatesSchema,
  quoteShippingTotalsSchema,
  quoteShippingVehiclesSchema,
} from "./shipping-estimate-schemas";

import type {
  QuoteShippingEstimates,
  QuoteShippingTotals,
  QuoteShippingVehicles,
  ShippingEstimateLine,
} from "./shipping-estimate-schemas";

const BASE = "/quote-shipping-estimates";

export async function estimateShippingTotals(
  lines: readonly ShippingEstimateLine[],
  signal?: AbortSignal,
): Promise<QuoteShippingTotals> {
  const { data } = await api.post<unknown>(`${BASE}/totals`, { lines }, { signal });
  return quoteShippingTotalsSchema.parse(data);
}

export interface EstimateVehiclesInput {
  /** Set on an existing quote: the BE then stores the run (ON_DEMAND) for the quote's detail card. */
  quoteId?: string;
  /** 1..20; the BE defaults to 1. */
  plannedDeliveryBatches: number;
  lines: readonly ShippingEstimateLine[];
}

export async function estimateShippingVehicles(
  input: EstimateVehiclesInput,
): Promise<QuoteShippingVehicles> {
  const { data } = await api.post<unknown>(`${BASE}/vehicles`, {
    ...(input.quoteId ? { quoteId: input.quoteId } : {}),
    plannedDeliveryBatches: input.plannedDeliveryBatches,
    lines: input.lines,
  });
  return quoteShippingVehiclesSchema.parse(data);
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
