import { useQuery } from "@tanstack/react-query";

import { QUERY_TIMES } from "@/lib/api/query-client";
import { createListQuery, createQueryKeys } from "@/lib/api/query-factory";

import { listLibraryGroups, listLibraryItems } from "./api";

import type { DesignLibraryKind } from "@/constants";
import type { LibraryItemListParams } from "./api";
import type { LibraryItem } from "./types";

/** Khoá gốc `design-library` (= mã resource BE) — mẫu và nhóm chung gốc vì số mẫu của nhóm đổi theo mẫu. */
const keys = createQueryKeys<LibraryItemListParams>("design-library");
export const designLibraryKeys = {
  ...keys,
  groups: (kind: DesignLibraryKind) => [...keys.all, "groups", kind] as const,
};

export const useLibraryItems = createListQuery<LibraryItem, LibraryItemListParams>(
  keys,
  listLibraryItems,
);

export function useLibraryGroups(kind: DesignLibraryKind, options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: designLibraryKeys.groups(kind),
    queryFn: ({ signal }) => listLibraryGroups(kind, signal),
    ...QUERY_TIMES.list,
    enabled: options?.enabled !== false,
  });
}
