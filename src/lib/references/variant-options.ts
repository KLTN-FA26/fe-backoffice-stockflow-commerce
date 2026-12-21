/**
 * Một quy cách theo id — SKU trên viên lọc "Quy cách" của lịch sử quy tắc in khi mở bằng link (`?variant=<id>`). Đọc API
 * danh mục quy cách có sẵn `GET /variants/{id}` (`product-variants:READ`). Đặt ở `lib/` để feature cách in không import
 * `features/product`.
 */

import { useQuery } from "@tanstack/react-query";
import { z } from "zod";

import { api } from "@/lib/api/client";
import { QUERY_TIMES } from "@/lib/api/query-client";

const variantOptionSchema = z.object({
  variantId: z.string(),
  sku: z.string(),
  name: z.string(),
  productName: z.string().nullish(),
});
export type VariantOption = z.infer<typeof variantOptionSchema>;

export const variantOptionKeys = {
  all: ["variant-options"] as const,
  one: (id: string) => [...variantOptionKeys.all, "one", id] as const,
};

export async function fetchVariantOption(id: string, signal?: AbortSignal) {
  const { data } = await api.get<unknown>(`/variants/${encodeURIComponent(id)}`, { signal });
  return variantOptionSchema.parse(data);
}

/** Một quy cách theo id — nhãn SKU của lọc mở bằng link (`?variant=<id>`). */
export function useVariantOption(id: string | null) {
  return useQuery({
    queryKey: variantOptionKeys.one(id ?? ""),
    queryFn: ({ signal }) => fetchVariantOption(id ?? "", signal),
    enabled: Boolean(id),
    ...QUERY_TIMES.list,
  });
}
