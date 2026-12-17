import { MARGIN_POLICY_API as A } from "@/constants/margin-policy";

import { api } from "@/lib/api/client";

import { defaultUpdateInput, impactInput, typePairInput } from "./form-schemas";
import { marginChangePage, marginImpactDto, marginPolicyDto, productTypeDto } from "./schemas";

import type { ChangeFilterParams, DefaultUpdateInput, ImpactInput, TypePairInput } from "./types";

export async function getMarginPolicy(signal?: AbortSignal) {
  const { data } = await api.get<unknown>(A.policy, { signal });
  return marginPolicyDto.parse(data);
}

export async function saveMarginDefaults(body: DefaultUpdateInput) {
  const { data } = await api.put<unknown>(A.defaults, defaultUpdateInput.parse(body));
  return marginPolicyDto.parse(data);
}

export async function saveTypePair({ typeId, body }: { typeId: string; body: TypePairInput }) {
  const { data } = await api.put<unknown>(A.productType(typeId), typePairInput.parse(body));
  return productTypeDto.parse(data);
}

/** 204 No Content: the type follows the company's pair again. */
export async function removeTypePair({
  typeId,
  version,
  note,
}: {
  typeId: string;
  version: number;
  note: string | null;
}) {
  await api.delete<unknown>(A.productType(typeId), {
    params: note ? { version, note } : { version },
  });
}

/** Writes nothing on the BE: what the unsaved change would do to the drafts. */
export async function previewMarginImpact(body: ImpactInput) {
  const { data } = await api.post<unknown>(A.impact, impactInput.parse(body));
  return marginImpactDto.parse(data);
}

export async function getMarginChanges(
  page: number,
  size: number,
  filter: ChangeFilterParams,
  signal?: AbortSignal,
) {
  const { data } = await api.get<unknown>(A.changes, { params: { ...filter, page, size }, signal });
  return marginChangePage.parse(data);
}
