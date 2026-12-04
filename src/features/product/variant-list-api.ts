import { api } from "@/lib/api/client";

import { beVariantListItemSchema, beVariantListPageSchema } from "./variant-list-schemas";

import type { VariantListItem, VariantListPage, VariantListParams } from "./variant-list-schemas";

/** `GET /variants` — danh sách biến thể của mọi sản phẩm (plan 2026-12-02 §5.2.1). Parse zod tại biên. */
export async function listAllVariants(
  params: VariantListParams,
  signal?: AbortSignal,
): Promise<VariantListPage> {
  const query = new URLSearchParams({
    page: String(Math.max(0, params.page)),
    size: String(params.size),
  });
  if (params.q?.trim()) query.set("q", params.q.trim());
  if (params.sku?.trim()) query.set("sku", params.sku.trim());
  if (params.productId) query.set("productId", params.productId);
  if (params.categoryId) query.set("categoryId", params.categoryId);
  for (const status of params.status ?? []) query.append("status", status);
  if (params.sort?.trim()) query.set("sort", params.sort.trim());
  const { data } = await api.get<unknown>("/variants", { params: query, signal });
  return beVariantListPageSchema.parse(data);
}

/** `GET /variants/{id}` — một quy cách kèm sản phẩm của nó, chỉ cần id quy cách (mở trang chi tiết từ "Quy cách"). */
export async function getVariantById(
  variantId: string,
  signal?: AbortSignal,
): Promise<VariantListItem> {
  const { data } = await api.get<unknown>(`/variants/${encodeURIComponent(variantId)}`, { signal });
  return beVariantListItemSchema.parse(data);
}
