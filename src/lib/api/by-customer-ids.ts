/**
 * What another module knows about the customers of one list page, read ONCE for the whole page beside the list itself
 * (audit bo-29, BE PR #497): the customer module cannot read orders and money, since those depend on it.
 */

import { z } from "zod";

import { api } from "./client";
import { ApiError } from "./error";

/** Most ids of one call (BE `Pages.MAX_PAGE_SIZE`; more answers 400 UNSUPPORTED_PARAMETER). */
export const MAX_CUSTOMER_IDS = 200;

/** 403 without the right to read it, 404 / 400 on a BE that does not have the endpoint yet. */
function isUnavailable(error: unknown): boolean {
  return error instanceof ApiError && [400, 403, 404].includes(error.status);
}

/** Items by customer id; `null` when it cannot be used at all, so the list leaves the column out and still works. */
export async function getByCustomerIds<T extends { customerId: string }>(
  path: string,
  customerIds: readonly string[],
  item: z.ZodType<T>,
  signal?: AbortSignal,
): Promise<Map<string, T> | null> {
  const ids = [...new Set(customerIds)].slice(0, MAX_CUSTOMER_IDS);
  if (ids.length === 0) return new Map();
  try {
    const { data } = await api.get<unknown>(path, {
      params: new URLSearchParams({ customerIds: ids.join(",") }),
      signal,
    });
    return new Map(
      z
        .array(item)
        .parse(data)
        .map((found) => [found.customerId, found]),
    );
  } catch (error) {
    if (isUnavailable(error)) return null;
    throw error;
  }
}
