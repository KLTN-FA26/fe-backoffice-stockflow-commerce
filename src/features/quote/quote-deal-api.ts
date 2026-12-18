/** The quote's pricing-request endpoints (HOP-DONG-API 2026-12-18 §6.1, §6.3). */

import { api } from "@/lib/api/client";

import { drawQuoteBodySchema, rebaseQuoteBodySchema } from "./quote-deal-schemas";
import { quoteDtoSchema } from "./schemas";

import type { Quote } from "./types";

/**
 * `POST /pricing-requests/{id}/quote` (HOP-DONG-API 2026-12-18 §6.1): draws the DRAFT quote from a COSTED pricing request,
 * each line at its suggested price. Idempotent: a second press answers the same quote.
 */
export async function drawQuote(input: {
  pricingRequestId: string;
  validUntil?: string;
}): Promise<Quote> {
  const { data } = await api.post<unknown>(
    `/pricing-requests/${encodeURIComponent(input.pricingRequestId)}/quote`,
    drawQuoteBodySchema.parse(input.validUntil ? { validUntil: input.validUntil } : {}),
  );
  return quoteDtoSchema.parse(data);
}

/**
 * `POST /quotes/{id}/pricing-request` (§6.3): a DRAFT takes a newer COSTED revision of its own request (after "changes
 * requested" or an absorbed merge ask); prices of SKUs still on it are kept.
 */
export async function rebaseQuote(input: {
  id: string;
  version: number;
  pricingRequestId: string;
}): Promise<Quote> {
  const { data } = await api.post<unknown>(
    `/quotes/${encodeURIComponent(input.id)}/pricing-request`,
    rebaseQuoteBodySchema.parse({
      version: input.version,
      pricingRequestId: input.pricingRequestId,
    }),
  );
  return quoteDtoSchema.parse(data);
}
