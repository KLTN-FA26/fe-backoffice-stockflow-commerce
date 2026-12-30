/** SKU riêng của mọi khách — BE `CustomerSkuController` (`product-variants:READ`). Parse một lần ở đây. */

import { api } from "@/lib/api/client";

import { customerSkuItemSchema, customerSkuPageSchema } from "./schemas";

import type { CustomerSkuItem, CustomerSkuListParams, CustomerSkuPage } from "./types";

/** `GET /customer-skus/listing`: lọc, sắp xếp và phân trang ở máy chủ. */
export async function listCustomerSkus(
  { status = [], page, size, ...filters }: CustomerSkuListParams,
  signal?: AbortSignal,
): Promise<CustomerSkuPage> {
  const params = new URLSearchParams({ page: String(page), size: String(size) });
  for (const [key, value] of Object.entries(filters)) if (value) params.set(key, value);
  for (const value of status) params.append("status", value);
  const { data } = await api.get<unknown>("/customer-skus/listing", { params, signal });
  return customerSkuPageSchema.parse(data);
}

/** `GET /customer-skus/{id}`: 404 CUSTOMER_SKU_NOT_FOUND, kể cả id của một quy cách. */
export async function getCustomerSku(id: string, signal?: AbortSignal): Promise<CustomerSkuItem> {
  const { data } = await api.get<unknown>(`/customer-skus/${encodeURIComponent(id)}`, { signal });
  return customerSkuItemSchema.parse(data);
}
