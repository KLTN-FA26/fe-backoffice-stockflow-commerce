/**
 * Hint beside the quote's "Kho dự kiến xuất" — API layer (owner decision 2026-12-06, BE
 * `QuoteWarehouseAvailabilityController`). Both need `sales-quotes:UPDATE` (Sales; a Sales Manager gets 403) and are
 * staff only:
 * - `POST /quotes/warehouse-availability {lines:[{sku, cartons}]}` — a draft's lines not saved yet; 400
 *   VALIDATION_FAILED, 409 CARTON_SPEC_MISSING, 429 past 120 calls a minute.
 * - `GET /quotes/{quoteId}/warehouse-availability` — the saved quote's lines (accepted cartons once accepted) and the
 *   warehouse it names now; 404 NOT_FOUND.
 */

import { api } from "@/lib/api/client";

import {
  quoteWarehouseAvailabilityInputSchema,
  quoteWarehouseAvailabilitySchema,
} from "./warehouse-availability-schemas";

import type {
  QuoteWarehouseAvailability,
  QuoteWarehouseAvailabilityInput,
} from "./warehouse-availability-schemas";

export async function checkWarehouseAvailability(
  input: QuoteWarehouseAvailabilityInput,
  signal?: AbortSignal,
): Promise<QuoteWarehouseAvailability> {
  const { data } = await api.post<unknown>(
    "/quotes/warehouse-availability",
    quoteWarehouseAvailabilityInputSchema.parse(input),
    { signal },
  );
  return quoteWarehouseAvailabilitySchema.parse(data);
}

export async function getQuoteWarehouseAvailability(
  quoteId: string,
  signal?: AbortSignal,
): Promise<QuoteWarehouseAvailability> {
  const { data } = await api.get<unknown>(
    `/quotes/${encodeURIComponent(quoteId)}/warehouse-availability`,
    { signal },
  );
  return quoteWarehouseAvailabilitySchema.parse(data);
}
