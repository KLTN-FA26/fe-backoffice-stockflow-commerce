import { z } from "zod";

import { ApiError } from "@/lib/api/error";
import { omittedOrNull } from "@/lib/validation/primitives";

export const mergeConflictDetailsSchema = z.object({
  count: omittedOrNull(z.number()),
  quoteNumber: omittedOrNull(z.string()),
  pendingMergeAsks: omittedOrNull(z.number()),
  baseQuoteId: omittedOrNull(z.string()),
  baseQuoteNumber: omittedOrNull(z.string()),
});

/** Error details are network data too; a future extra property must not break the explanation. */
export function mergeConflictDetails(error: unknown) {
  if (!(error instanceof ApiError)) return null;
  const parsed = mergeConflictDetailsSchema.safeParse(error.details ?? {});
  return parsed.success ? parsed.data : null;
}
