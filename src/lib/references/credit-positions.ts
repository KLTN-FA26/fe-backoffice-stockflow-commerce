/**
 * The credit a customer has and how much of it is used now (15 BR-10, BE `CreditPositionResponse`,
 * `customer-credit-profiles:READ`). One customer's own page reads it by itself; lists that name customers read it here, once
 * per page.
 */

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { z } from "zod";

import { getByCustomerIds } from "@/lib/api/by-customer-ids";
import { QUERY_TIMES } from "@/lib/api/query-client";
import { QUERY_ROOTS } from "@/lib/api/query-roots";

/**
 * Jackson non_null: `creditLimit`, `creditTermDays`, `availableCredit` are absent for a customer who may not pay later;
 * `oldestOverdueDueDate` without anything overdue.
 */
export const creditPositionDtoSchema = z.object({
  customerId: z.string(),
  creditLimit: z.number().nullish(),
  creditTermDays: z.number().int().nullish(),
  /** After-delivery installments of signed contracts still owed + cancellation fees not paid yet. */
  exposure: z.number(),
  /** Limit − exposure (never negative). */
  availableCredit: z.number().nullish(),
  currency: z.string(),
  hasOverdue: z.boolean(),
  /** What is still to be paid on the overdue installments. */
  overdueAmount: z.number().nullish(),
  oldestOverdueDueDate: z.string().nullish(),
});
export type CreditPosition = z.infer<typeof creditPositionDtoSchema>;

/**
 * `GET /orders/credit-positions?customerIds=…` for the customers on the page. Under the customers' root: saving a limit
 * refreshes it. `data === null` = cannot be used (no right, older BE) → no column. A customer without a limit is still in it
 * (what they owe, what is overdue).
 */
export function useCreditPositions(customerIds: readonly string[], enabled = true) {
  return useQuery({
    queryKey: [...QUERY_ROOTS.customers, "credit-positions", [...customerIds].sort()] as const,
    queryFn: ({ signal }) =>
      getByCustomerIds("/orders/credit-positions", customerIds, creditPositionDtoSchema, signal),
    enabled: enabled && customerIds.length > 0,
    placeholderData: keepPreviousData,
    ...QUERY_TIMES.list,
  });
}
