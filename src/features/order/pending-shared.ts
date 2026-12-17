/**
 * TEMPORARY (P8, built before P0 landed): the BE enums the order progress tab needs, which belong in
 * `src/constants/statuses.ts` (owned by P0). Swap for P0's constants when merging; nothing else lives here.
 */

/** BE `OrderProgressSteps.Key`, in order. */
export const ORDER_PROGRESS_STEPS = [
  "CONTRACT",
  "PAYMENT",
  "PRODUCTION",
  "RECEIVING",
  "PICKING",
  "CARTON_CHECK",
  "VEHICLE",
  "DEPARTED",
  "IN_TRANSIT",
  "DELIVERED",
] as const;

/** BE `OrderProgressSteps.State`. */
export const ORDER_PROGRESS_STATES = ["DONE", "CURRENT", "TODO", "SKIPPED"] as const;
