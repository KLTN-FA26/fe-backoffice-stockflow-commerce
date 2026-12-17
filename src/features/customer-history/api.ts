/**
 * BE `CustomerHistoryController` / `CustomerHistoryMarginsController` (`/api/v1/orders/customer-history`): worked out when
 * opened, never stored. `skus` asks the last price of exactly those SKUs (repeated parameter, at most 100); none asks the
 * 50 sold most recently. No paging, no other filter.
 */

import { api } from "@/lib/api/client";

import { customerHistoryDtoSchema, customerHistoryMarginsDtoSchema } from "./schemas";

import type { CustomerHistory, CustomerHistoryMargins } from "./types";

export const CUSTOMER_HISTORY_PATHS = {
  summary: (customerId: string) => `/orders/customer-history/${encodeURIComponent(customerId)}`,
  margins: (customerId: string) =>
    `/orders/customer-history/${encodeURIComponent(customerId)}/margins`,
};

function skuParams(skus: readonly string[]): URLSearchParams {
  const params = new URLSearchParams();
  for (const sku of skus) params.append("skus", sku);
  return params;
}

export async function getCustomerHistory(
  customerId: string,
  skus: readonly string[],
  signal?: AbortSignal,
): Promise<CustomerHistory> {
  const { data } = await api.get<unknown>(CUSTOMER_HISTORY_PATHS.summary(customerId), {
    params: skuParams(skus),
    signal,
  });
  return customerHistoryDtoSchema.parse(data);
}

export async function getCustomerHistoryMargins(
  customerId: string,
  skus: readonly string[],
  signal?: AbortSignal,
): Promise<CustomerHistoryMargins> {
  const { data } = await api.get<unknown>(CUSTOMER_HISTORY_PATHS.margins(customerId), {
    params: skuParams(skus),
    signal,
  });
  return customerHistoryMarginsDtoSchema.parse(data);
}
