import { FREIGHT_DISTANCE_API as A } from "@/constants/freight-distance";

import { api } from "@/lib/api/client";

import {
  estimateDto,
  estimateInput,
  policyDto,
  policyInput,
  policyPageDto,
} from "./distance-schemas";

import type { EstimateInput, PolicyInput } from "./distance-types";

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
export async function estimateDistance(body: EstimateInput) {
  const { data } = await api.post<unknown>(A.estimate, estimateInput.parse(body));
  return estimateDto.parse(data);
}
