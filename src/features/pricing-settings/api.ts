import { z } from "zod";

import { PRICING_API as A } from "@/constants/pricing-settings";

import { api } from "@/lib/api/client";

import {
  plateChangePage,
  plateCreateInput,
  plateFeeDto,
  plateLookupDto,
  plateUpdateInput,
  thresholdChangePage,
  thresholdDto,
  thresholdInput,
} from "./schemas";

import type { PlateCreate, PlateUpdate, ThresholdInput } from "./types";

export async function getThreshold(signal?: AbortSignal) {
  const { data } = await api.get<unknown>(A.threshold, { signal });
  return thresholdDto.parse(data);
}
export async function saveThreshold(body: ThresholdInput) {
  const { data } = await api.put<unknown>(A.threshold, thresholdInput.parse(body));
  return thresholdDto.parse(data);
}
export async function getThresholdChanges(page: number, size: number, signal?: AbortSignal) {
  const { data } = await api.get<unknown>(A.thresholdChanges, { params: { page, size }, signal });
  return thresholdChangePage.parse(data);
}
export async function getPlateFees(signal?: AbortSignal) {
  const { data } = await api.get<unknown>(A.plateFees, { signal });
  return z.array(plateFeeDto).parse(data);
}
export async function createPlateFee(body: PlateCreate) {
  const { data } = await api.post<unknown>(A.plateFees, plateCreateInput.parse(body));
  return plateFeeDto.parse(data);
}
export async function updatePlateFee({ id, body }: { id: string; body: PlateUpdate }) {
  const { data } = await api.put<unknown>(A.plateFee(id), plateUpdateInput.parse(body));
  return plateFeeDto.parse(data);
}
export async function deletePlateFee({ id, version }: { id: string; version: number }) {
  const { data } = await api.delete<unknown>(A.plateFee(id), { params: { version } });
  return z.null().parse(data);
}
export async function getPlateChanges(page: number, size: number, signal?: AbortSignal) {
  const { data } = await api.get<unknown>(A.plateChanges, { params: { page, size }, signal });
  return plateChangePage.parse(data);
}
export async function lookupPlateFee(sku: string, colours?: number, signal?: AbortSignal) {
  const { data } = await api.get<unknown>(A.plateLookup, { params: { sku, colours }, signal });
  return plateLookupDto.parse(data);
}
