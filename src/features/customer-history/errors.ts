import { CUSTOMER_HISTORY_LABELS as L } from "@/constants/labels-customer-history";

import { ApiError } from "@/lib/api/error";
import { serverErrorMessage } from "@/lib/api/error-message";
import { salesOwnerErrorMessage } from "@/lib/references/sales-owner-access";

/**
 * Why the card did not load: 409 CUSTOMER_OWNED_BY_OTHER_SALES (Sales Staff reading a customer they do not act for, BE
 * `CustomerSalesHistoryService.requireReadable`), 403, else the BE's message or the card's own sentence.
 */
export function customerHistoryErrorMessage(
  error: unknown,
  fallback: string = L.loadError,
): string {
  const owned = salesOwnerErrorMessage(error);
  if (owned) return owned;
  if (error instanceof ApiError && error.status === 403) return L.forbidden;
  return serverErrorMessage(error, {}, fallback);
}
