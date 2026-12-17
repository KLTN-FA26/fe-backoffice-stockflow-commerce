/**
 * TEMPORARY (P8, built before P0 landed): the BE enums this package needs, which belong in `src/constants/statuses.ts`
 * (owned by P0). Swap for P0's constants when merging; nothing else lives here.
 */

/** BE `QuoteRequestProgress.StepKey`, in order. */
export const QUOTE_REQUEST_PROGRESS_STEPS = [
  "SALES_REVIEW",
  "TECHNICAL_REVIEW",
  "COSTING",
  "DRAFTING",
  "PRICE_REVIEW",
  "SENT",
  "CUSTOMER_ANSWER",
] as const;

/** BE `QuoteRequestProgress.State`. */
export const QUOTE_REQUEST_PROGRESS_STATES = ["DONE", "CURRENT", "TODO", "SKIPPED"] as const;
