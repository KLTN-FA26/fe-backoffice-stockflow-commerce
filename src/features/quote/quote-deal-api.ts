/**
 * The quote's pricing-request endpoint (HOP-DONG-API 2026-12-18 §6.3). Drawing the quote (§6.1) is the pricing
 * request's own action ("Lập báo giá"), in `features/pricing-request`.
 */

import { api } from "@/lib/api/client";

import { rebaseQuoteBodySchema } from "./quote-deal-schemas";
import { quoteDtoSchema } from "./schemas";

import type { Quote } from "./types";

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
