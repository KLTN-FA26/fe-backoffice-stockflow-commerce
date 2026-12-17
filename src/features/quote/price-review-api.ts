/**
 * The price review of a quote — API layer (BE `QuoteController`: `/price-approval`, `/price-rejection`,
 * `/price-review-withdrawal`, `GET /price-review/margins`; B2.3, 14 BR-10). Every write sends the `version` on screen
 * (BE 409 OPTIMISTIC_LOCK when it is stale). Parsed at the boundary.
 */

import { api } from "@/lib/api/client";

import { priceApprovalBodySchema, priceReviewMarginsDtoSchema } from "./quote-costing-schemas";
import { quoteDtoSchema } from "./schemas";

import type { Quote, PriceReviewMargins } from "./types";

const byId = (id: string) => `/quotes/${encodeURIComponent(id)}`;

export interface PriceReviewTarget {
  id: string;
  version: number;
}

async function post(id: string, path: string, body: object): Promise<Quote> {
  const { data } = await api.post<unknown>(`${byId(id)}/${path}`, body);
  return quoteDtoSchema.parse(data);
}

/**
 * BE `QuoteRequests.PriceApproval`: the Sales Manager approves, the quote is sent at once. A blank note is left out (the
 * BE strips it to null); `noteToSales` is sent only with a note, since the BE stores it only then
 * (`noteToSales && text != null`). A price below cost on the approval day needs the note (400
 * QUOTE_BELOW_COST_REASON_REQUIRED).
 */
export function approveQuotePrice({
  id,
  version,
  note,
  noteToSales,
}: PriceReviewTarget & { note?: string; noteToSales?: boolean }) {
  const text = note?.trim() ?? "";
  const body = priceApprovalBodySchema.parse({
    version,
    ...(text ? { note: text } : {}),
    ...(text && noteToSales ? { noteToSales: true } : {}),
  });
  return post(id, "price-approval", body);
}

/** BE `QuoteRequests.PriceRejection`: a reason is required (≤ 500); the draft goes back to Sales. */
export const rejectQuotePrice = ({ id, version, reason }: PriceReviewTarget & { reason: string }) =>
  post(id, "price-rejection", { version, reason: reason.trim() });

/** 14 BR-10: Sales take a quote waiting for approval back to change it (`sales-quotes:UPDATE`). */
export const withdrawQuotePriceReview = ({ id, version }: PriceReviewTarget) =>
  post(id, "price-review-withdrawal", { version });

/**
 * B2.3, D1: the latest review with each break's cost and margin — for `sales-quote-price-approvals:APPROVE` only (403
 * otherwise); 409 QUOTE_PRICE_REVIEW_NOT_PENDING when the quote was never sent for review.
 */
export async function getPriceReviewMargins(
  id: string,
  signal?: AbortSignal,
): Promise<PriceReviewMargins> {
  const { data } = await api.get<unknown>(`${byId(id)}/price-review/margins`, { signal });
  return priceReviewMarginsDtoSchema.parse(data);
}
