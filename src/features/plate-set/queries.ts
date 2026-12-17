import { useQuery } from "@tanstack/react-query";

import { PLATE_SET_QUERY_ROOT } from "@/constants/plate-set";
import { QUERY_TIMES } from "@/lib/api/query-client";
import { createDetailQuery, createListQuery, createQueryKeys } from "@/lib/api/query-factory";

import { getPlateSet, getPlateSetting, listPlateSets } from "./api";

import type { ListPlateSetParams } from "./api";
import type { PlateSet } from "./types";

const base = createQueryKeys<ListPlateSetParams>(PLATE_SET_QUERY_ROOT);

/** Khoá gốc `production-plate-sets` (= resource BE); cài báo trước nằm dưới cùng root. */
export const plateSetKeys = {
  ...base,
  setting: () => [...base.all, "setting"] as const,
};

export const usePlateSets = createListQuery<PlateSet, ListPlateSetParams>(
  plateSetKeys,
  listPlateSets,
);

export const usePlateSet = createDetailQuery<PlateSet>(plateSetKeys, getPlateSet);

export function usePlateSetting(enabled = true) {
  return useQuery({
    queryKey: plateSetKeys.setting(),
    queryFn: ({ signal }) => getPlateSetting(signal),
    enabled,
    ...QUERY_TIMES.detail,
  });
}
