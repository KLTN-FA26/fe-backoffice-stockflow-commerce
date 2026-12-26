"use client";

import { ADMIN_ROUTES, QUOTE_PRICE_APPROVAL_PERMISSIONS } from "@/constants";

import { useAuthStore } from "@/lib/auth";
import { useCan } from "@/lib/auth/components/Can";

import { useQuotes } from "@/features/quote/queries";
import { isPriceReviewSubmitter } from "@/features/quote/selectors";

import type { QueueItem } from "@/components/backoffice/NextInQueue";
import type { Quote } from "@/features/quote/types";

/**
 * Whether this viewer decides the prices the quote waits on: holds `sales-quote-price-approvals:APPROVE` and did not send
 * them (14 BR-10, four eyes). UI-only, Backend phải re-check.
 */
export function useDecidesPrice(quote: Quote | undefined): boolean {
  const canApprove = useCan(QUOTE_PRICE_APPROVAL_PERMISSIONS.approve);
  const meId = useAuthStore((state) => state.user?.userId ?? null);
  return (
    !!quote &&
    quote.status === "DRAFT" &&
    quote.priceReviewPending &&
    canApprove &&
    !isPriceReviewSubmitter(quote, meId)
  );
}

/**
 * The next quote whose prices wait for approval, read from the list's own waiting filter once this one was decided:
 * `undefined` while it is read or when it cannot be, `null` when none is left.
 */
export function useNextPriceReview(
  quoteId: string,
  enabled: boolean,
): QueueItem | null | undefined {
  const canApprove = useCan(QUOTE_PRICE_APPROVAL_PERMISSIONS.approve);
  const asked = enabled && canApprove;
  const { data } = useQuotes({ priceReview: "PENDING", page: 0, size: 1 }, { enabled: asked });
  if (!asked || !data) return undefined;
  const row = data.items[0];
  if (!row) return null;
  // The answer read before this decision, still being read again
  if (row.id === quoteId) return undefined;
  return {
    code: row.quoteNumber,
    href: ADMIN_ROUTES.quotes.detail(row.id),
    waiting: data.totalElements,
  };
}
