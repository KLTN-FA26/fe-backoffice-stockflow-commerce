/**
 * Tiến độ yêu cầu báo giá (BE `QuoteRequestProgressController.staff`, `sales-quotes:READ`). BE: 403 với khách cổng, 404
 * không có yêu cầu, 409 `CUSTOMER_OWNED_BY_OTHER_SALES` khi người đọc không lo khách này. Parse tại biên.
 */

import { api } from "@/lib/api/client";

import { quoteRequestProgressSchema } from "./progress-schemas";

import type { QuoteRequestProgress } from "./progress-schemas";

export async function getQuoteRequestProgress(
  requestId: string,
  signal?: AbortSignal,
): Promise<QuoteRequestProgress> {
  const { data } = await api.get<unknown>(
    `/design-project-quote-requests/${encodeURIComponent(requestId)}/progress`,
    { signal },
  );
  return quoteRequestProgressSchema.parse(data);
}
