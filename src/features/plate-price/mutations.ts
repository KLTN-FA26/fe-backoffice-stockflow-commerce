import { PLATE_PRICE_LABELS as L } from "@/constants/labels-plate-price";

import { createMutation } from "@/lib/api/query-factory";
import { QUERY_ROOTS } from "@/lib/api/query-roots";
import { withStaleRefetch } from "@/lib/api/stale-refetch";

import { removePlatePrice, savePlatePrice } from "./api";
import { platePriceKeys } from "./queries";

/**
 * A saved price fills in the plate sets that waited for one (BE rule 5), which moves the plate fees of draft quotes and the
 * plate work of pricing requests, and it is what a design's approval shows. A stale version or a price, method or product
 * type gone meanwhile reloads the list.
 */
const invalidate = [
  platePriceKeys.all,
  QUERY_ROOTS.plateSets,
  QUERY_ROOTS.quotes,
  QUERY_ROOTS.pricingRequests,
  QUERY_ROOTS.designs,
];
const stale = [platePriceKeys.all];
const staleCodes = [
  "OPTIMISTIC_LOCK",
  "PLATE_PRICE_NOT_FOUND",
  "PRINT_METHOD_NOT_FOUND",
  "PRINT_PRODUCT_TYPE_NOT_FOUND",
];

export const useSavePlatePrice = withStaleRefetch(
  createMutation(savePlatePrice, { invalidate, successMessage: L.saved, showErrorToast: false }),
  stale,
  staleCodes,
);
export const useRemovePlatePrice = withStaleRefetch(
  createMutation(removePlatePrice, {
    invalidate,
    successMessage: L.removed,
    showErrorToast: false,
  }),
  stale,
  staleCodes,
);
