import { ApiError } from "@/lib/api/error";

/**
 * Refusals that mean the review on screen is no longer the one to decide (BE `QuoteService.lock` → 409
 * OPTIMISTIC_LOCK; `waitingReview` → 409 QUOTE_PRICE_REVIEW_NOT_PENDING: approved, rejected or withdrawn meanwhile by
 * someone else): the mutation reloads the quote, the dialog closes and the page says why (toast).
 */
const CLOSING_CODES = [
  "OPTIMISTIC_LOCK",
  "CONFLICT",
  "QUOTE_PRICE_REVIEW_NOT_PENDING",
  "INVALID_QUOTE_TRANSITION",
] as const;

export function closesReviewDialog(error: unknown): boolean {
  return error instanceof ApiError && (CLOSING_CODES as readonly string[]).includes(error.code);
}
