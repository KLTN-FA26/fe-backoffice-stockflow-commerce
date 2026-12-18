/**
 * Loại sản phẩm in và gán tay quy cách — API layer (BE `PrintProductTypeController`; FE-02 §B2). Parse tại biên. Không
 * xoá loại, chỉ bật / tắt; tắt thì không khớp nữa, kể cả quy cách gán tay. `version` cũ → 409 `OPTIMISTIC_LOCK`.
 */

import { api } from "@/lib/api/client";

import { printProductTypeDtoSchema } from "./schemas";
import { typeMemberListSchema, unmatchedListSchema, variantTypeSchema } from "./schemas-product-type";

import type { PrintProductType, TypeMember, UnmatchedTemplate, VariantType } from "./types";

const TYPES = "/print-product-types";
const typeById = (id: string) => `${TYPES}/${encodeURIComponent(id)}`;
const variantType = (variantId: string) => `/print-variant-types/${encodeURIComponent(variantId)}`;

export async function listUnmatchedTemplates(signal?: AbortSignal): Promise<UnmatchedTemplate[]> {
  const { data } = await api.get<unknown>(`${TYPES}/unmatched`, { signal });
  return unmatchedListSchema.parse(data);
}

export async function listTypeMembers(id: string, signal?: AbortSignal): Promise<TypeMember[]> {
  const { data } = await api.get<unknown>(`${typeById(id)}/variants`, { signal });
  return typeMemberListSchema.parse(data);
}

export async function createProductType(body: Record<string, unknown>): Promise<PrintProductType> {
  const { data } = await api.post<unknown>(TYPES, body);
  return printProductTypeDtoSchema.parse(data);
}

export async function updateProductType({
  id,
  body,
}: {
  id: string;
  body: Record<string, unknown>;
}): Promise<PrintProductType> {
  const { data } = await api.put<unknown>(typeById(id), body);
  return printProductTypeDtoSchema.parse(data);
}

export async function setProductTypeStatus({
  id,
  activate,
  version,
  note,
}: {
  id: string;
  activate: boolean;
  version: number;
  note?: string;
}): Promise<PrintProductType> {
  const { data } = await api.post<unknown>(`${typeById(id)}/${activate ? "activation" : "deactivation"}`, {
    version,
    ...(note ? { note } : {}),
  });
  return printProductTypeDtoSchema.parse(data);
}

/** Gán tay hiện tại của quy cách; `null` khi theo tự khớp. */
export async function getVariantType(variantId: string): Promise<VariantType | null> {
  const { data } = await api.get<unknown>(variantType(variantId));
  return data == null ? null : variantTypeSchema.parse(data);
}

/** Gán tay hoặc chuyển loại: gửi `version` của gán tay đã đọc (vắng khi chưa có). */
export async function assignVariantType({
  variantId,
  printProductTypeId,
  note,
}: {
  variantId: string;
  printProductTypeId: string;
  note?: string;
}): Promise<VariantType> {
  const current = await getVariantType(variantId);
  const { data } = await api.put<unknown>(variantType(variantId), {
    printProductTypeId,
    ...(current ? { version: current.version } : {}),
    ...(note ? { note } : {}),
  });
  return variantTypeSchema.parse(data);
}

/** Bỏ gán tay → về tự khớp (204). Đọc `version` trước, BE đòi đúng phiên bản đang có. */
export async function unassignVariantType({ variantId, note }: { variantId: string; note?: string }): Promise<void> {
  const current = await getVariantType(variantId);
  if (!current) return;
  await api.delete(variantType(variantId), {
    params: { version: current.version, ...(note ? { note } : {}) },
  });
}
