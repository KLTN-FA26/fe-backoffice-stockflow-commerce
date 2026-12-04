import { z } from "zod";

import { PRICING_API as A } from "@/constants/pricing-settings";

import { api } from "@/lib/api/client";

import {
  estimateDto,
  estimateInput,
  originChangeDto,
  originDto,
  originInput,
  policyDto,
  policyInput,
  policyPageDto,
} from "./distance-schemas";

import type { EstimateInput, OriginInput, PolicyInput } from "./distance-types";

export async function getDistancePolicy(signal?: AbortSignal) {
  const { data } = await api.get<unknown>(A.policy, { signal });
  return policyDto.parse(data);
}
export async function saveDistancePolicy(body: PolicyInput) {
  const { data } = await api.put<unknown>(A.policy, policyInput.parse(body));
  return policyDto.parse(data);
}
export async function getDistanceVersions(page: number, size: number, signal?: AbortSignal) {
  const { data } = await api.get<unknown>(A.versions, { params: { page, size }, signal });
  return policyPageDto.parse(data);
}
export async function getOrigins(signal?: AbortSignal) {
  const { data } = await api.get<unknown>(A.origins, { signal });
  return z.array(originDto).parse(data);
}
/** `GET /freight-settings/origins/changes` — newest first, at most 200 (`sales-freight-budget-settings:READ`). */
export async function getOriginChanges(signal?: AbortSignal) {
  const { data } = await api.get<unknown>(A.originChanges, { signal });
  return z.array(originChangeDto).parse(data);
}
export async function saveOrigin({
  warehouseId,
  body,
}: {
  warehouseId: string;
  body: OriginInput;
}) {
  const { data } = await api.put<unknown>(A.origin(warehouseId), originInput.parse(body));
  return originDto.parse(data);
}
export async function estimateDistance(body: EstimateInput) {
  const { data } = await api.post<unknown>(A.estimate, estimateInput.parse(body));
  return estimateDto.parse(data);
}
