import Link from "next/link";

import { ADMIN_ROUTES } from "@/constants";
import { FINAL_ROUND_LABELS as F } from "@/constants/labels-final-round";

import { ApiError } from "@/lib/api/error";
import { mergeConflictDetails } from "@/lib/domain/merge-conflict";

import { quoteErrorMessage } from "@/features/quote/errors";

/**
 * 409 `QUOTE_MERGE_ASK_PENDING`: on a supplement whose asks wait on its base quote BE names that quote
 * (`details.baseQuoteId` / `baseQuoteNumber`, audit Q2) and the link opens its merge asks; otherwise the asks are this
 * quote's own, so BE's sentence (with the count) and a link to this quote's asks.
 */
export function QuoteMergeError({ error, quoteId }: { error: unknown; quoteId: string }) {
  if (!(error instanceof ApiError) || error.code !== "QUOTE_MERGE_ASK_PENDING") return null;
  const details = mergeConflictDetails(error);
  return (
    <p className="text-ink-secondary text-sm">
      {details?.baseQuoteNumber
        ? F.quoteMergePending(details.baseQuoteNumber)
        : quoteErrorMessage(error)}{" "}
      <Link
        className="text-accent-text hover:underline"
        href={`${ADMIN_ROUTES.quotes.detail(details?.baseQuoteId ?? quoteId)}#merge-asks`}
      >
        {F.mergeAsks}
      </Link>
    </p>
  );
}
