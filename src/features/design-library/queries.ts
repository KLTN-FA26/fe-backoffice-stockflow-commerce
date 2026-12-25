import { useQuery } from "@tanstack/react-query";

import { QUERY_TIMES } from "@/lib/api/query-client";
import { createListQuery, createQueryKeys } from "@/lib/api/query-factory";

import { listLibraryGroups, listLibraryItems } from "./api";
import { getLibraryText } from "./api-texts";

import type { DesignLibraryKind } from "@/constants";
import type { LibraryItemListParams } from "./api";
import type { LibraryRow } from "./types";

/** Khoá gốc `design-library` (= mã resource BE) — mẫu và nhóm chung gốc vì số mẫu của nhóm đổi theo mẫu. */
const keys = createQueryKeys<LibraryItemListParams>("design-library");
export const designLibraryKeys = {
  ...keys,
  groups: (kind: DesignLibraryKind) => [...keys.all, "groups", kind] as const,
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
