/** API mẫu ghép của kho mẫu (BE `DesignLibrarySampleController`); hiện / ẩn và xoá đi chung `api.ts`. */

import { api } from "@/lib/api/client";

import { samplePath, SAMPLES } from "./api";
import {
  librarySampleDtoSchema,
  librarySamplePageDtoSchema,
  sampleDrawingDtoSchema,
} from "./schemas-samples";

import type { DesignLibraryStatus, SampleFamily, SampleLayout } from "@/constants";
import type { ListQueryParams, PaginatedResponse } from "@/lib/api/query-factory";
import type { SampleBody } from "./sample/sample-body";
import type { LibrarySample, SampleDrawing } from "./types";

export interface LibrarySampleListParams extends ListQueryParams {
  status?: DesignLibraryStatus;
  layout?: SampleLayout;
  /** Chỉ mẫu dùng cho loại sản phẩm này. */
  family?: SampleFamily;
}

export async function listLibrarySamples(
  params: LibrarySampleListParams,
  signal?: AbortSignal,
): Promise<PaginatedResponse<LibrarySample>> {
  const { data } = await api.get<unknown>(SAMPLES, { params, signal });
  return librarySamplePageDtoSchema.parse(data);
}

export async function getLibrarySample(id: string, signal?: AbortSignal): Promise<LibrarySample> {
  const { data } = await api.get<unknown>(samplePath(id), { signal });
  return librarySampleDtoSchema.parse(data);
}

export async function getSampleDrawing(key: string, signal?: AbortSignal): Promise<SampleDrawing> {
  const { data } = await api.get<unknown>(`${SAMPLES}/drawings/${encodeURIComponent(key)}`, {
    signal,
  });
  return sampleDrawingDtoSchema.parse(data);
}

export interface SaveLibrarySampleInput {
  /** `null` = mẫu mới (BE luôn để ẩn). */
  current: { id: string; version: number } | null;
  body: SampleBody;
}

export async function saveLibrarySample({
  current,
  body,
}: SaveLibrarySampleInput): Promise<LibrarySample> {
  const { data } = current
    ? await api.put<unknown>(samplePath(current.id), { ...body, version: current.version })
    : await api.post<unknown>(SAMPLES, body);
  return librarySampleDtoSchema.parse(data);
}
