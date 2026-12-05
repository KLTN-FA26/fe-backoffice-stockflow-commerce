import { api } from "@/lib/api/client";

import {
  discontinuationExtrasSchema,
  openReferencesSchema,
  productVersionOnlySchema,
  productVersionPageSchema,
} from "./lifecycle-schemas";

import type { OpenReferences, ProductVersionPage } from "./lifecycle-schemas";

const productPath = (id: string) => `/products/${encodeURIComponent(id)}`;

/** BE: chỉ xoá sản phẩm DRAFT (kèm biến thể và ảnh); `version` bắt buộc ở query. */
export async function deleteProduct(input: { id: string; version: number }): Promise<void> {
  const { version } = productVersionOnlySchema.parse({ version: input.version });
  await api.delete(productPath(input.id), { params: { version } });
}

export async function getOpenReferences(id: string, signal?: AbortSignal): Promise<OpenReferences> {
  const { data } = await api.get<unknown>(`${productPath(id)}/open-references`, { signal });
  return openReferencesSchema.parse(data);
}

export async function listProductVersions(
  id: string,
  params: { page?: number; size?: number } = {},
  signal?: AbortSignal,
): Promise<ProductVersionPage> {
  const { data } = await api.get<unknown>(`${productPath(id)}/versions`, {
    params: { page: params.page ?? 0, size: params.size ?? 20 },
    signal,
  });
  return productVersionPageSchema.parse(data);
}

/** Phần mở rộng của `ProductDiscontinuationResponse` ngoài các trường sản phẩm. */
export function parseDiscontinuationExtras(data: unknown) {
  return discontinuationExtrasSchema.parse(data);
}
