import { queryOptions, useQueries, useQuery } from "@tanstack/react-query";

import { QUERY_TIMES } from "@/lib/api/query-client";
import { createListQuery, createQueryKeys } from "@/lib/api/query-factory";

import { listLibraryGroups, listLibraryItems } from "./api";
import { getLibrarySample, getSampleDrawing, listLibrarySamples } from "./api-samples";
import { getLibraryText } from "./api-texts";

import type { DesignLibraryKind } from "@/constants";
import type { LibraryItemListParams } from "./api";
import type { LibrarySampleListParams } from "./api-samples";
import type { LibraryRow, LibrarySample } from "./types";

/** Khoá gốc `design-library` (= mã resource BE) — mẫu và nhóm chung gốc vì số mẫu của nhóm đổi theo mẫu. */
const keys = createQueryKeys<LibraryItemListParams>("design-library");
export const designLibraryKeys = {
  ...keys,
  groups: (kind: DesignLibraryKind) => [...keys.all, "groups", kind] as const,
  samples: (params?: LibrarySampleListParams) => [...keys.all, "samples", params] as const,
};

export const useLibraryItems = createListQuery<LibraryRow, LibraryItemListParams>(
  keys,
  listLibraryItems,
);

/** Một mẫu chữ cho màn soạn. Không tự tải lại khi quay lại cửa sổ: bản đang sửa dở so với `version` đã đọc. */
export function useLibraryText(id: string, options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: keys.detail(id),
    queryFn: ({ signal }) => getLibraryText(id, signal),
    ...QUERY_TIMES.detail,
    enabled: options?.enabled !== false,
  });
}

export function useLibraryGroups(kind: DesignLibraryKind, options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: designLibraryKeys.groups(kind),
    queryFn: ({ signal }) => listLibraryGroups(kind, signal),
    ...QUERY_TIMES.list,
    enabled: options?.enabled !== false,
  });
}

/** Danh sách mẫu ghép; nằm dưới gốc chung nên sửa gì trong kho cũng làm mới. */
export const useLibrarySamples = createListQuery<LibrarySample, LibrarySampleListParams>(
  { ...keys, list: designLibraryKeys.samples },
  listLibrarySamples,
);

/** Một mẫu ghép cho màn soạn; cùng cách giữ bản đang sửa như `useLibraryText`. */
export function useLibrarySample(id: string, options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: keys.detail(id),
    queryFn: ({ signal }) => getLibrarySample(id, signal),
    ...QUERY_TIMES.detail,
    enabled: options?.enabled !== false,
  });
}

/** Nét của một hình mà mẫu giữ. Một khoá luôn là một hình nên đọc một lần, và không nằm dưới gốc `design-library`. */
export const sampleDrawingQuery = (key: string) =>
  queryOptions({
    queryKey: ["design-library-sample-drawing", key] as const,
    queryFn: ({ signal }) => getSampleDrawing(key, signal),
    staleTime: Infinity,
  });
export const useSampleDrawing = (key: string | undefined) =>
  useQuery({ ...sampleDrawingQuery(key ?? ""), enabled: Boolean(key) });
/** Nét của nhiều hình cùng lúc, theo khoá; `isReady` khi đã đọc đủ. */
export const useSampleDrawings = (keys: readonly string[]) =>
  useQueries({
    queries: [...new Set(keys)].map(sampleDrawingQuery),
    combine: (results) => ({
      byKey: new Map(results.flatMap(({ data }) => (data ? [[data.key, data] as const] : []))),
      isReady: results.every(({ data }) => data !== undefined),
    }),
  });
