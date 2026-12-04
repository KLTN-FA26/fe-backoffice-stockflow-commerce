import { useQuery } from "@tanstack/react-query";

import { BIN_PACKING_QUERY_KEYS, PUTAWAY_QUERY_KEYS } from "@/constants";
import { createDetailQuery, createListQuery, createQueryKeys } from "@/lib/api/query-factory";

import { getPutawayTask, getSuggestionPacking, listPutawayTasks } from "./api";

import type { ListPutawayParams } from "./api";
import type { PutawayTask, PutawayTaskPage } from "./types";

export const putawayKeys = createQueryKeys<ListPutawayParams>(PUTAWAY_QUERY_KEYS.all);

export const usePutawayTasks = createListQuery<PutawayTask, ListPutawayParams, PutawayTaskPage>(
  putawayKeys,
  listPutawayTasks,
);

/**
 * Bin gợi ý đổi theo tồn lúc xem (docs 05 BR-03) — không giữ cache cũ: mỗi lần mở màn cất là tính lại.
 */
export const usePutawayTask = createDetailQuery<PutawayTask>(putawayKeys, getPutawayTask, {
  staleTime: 0,
});

export const suggestionPackingKeys = {
  all: [BIN_PACKING_QUERY_KEYS.suggestion] as const,
  detail: (taskId: string, locationCode: string) =>
    [BIN_PACKING_QUERY_KEYS.suggestion, taskId, locationCode] as const,
};

/** Xếp thử ô gợi ý — tính lúc xem như chính gợi ý (không giữ cache cũ); chỉ gọi khi hộp thoại mở. */
export function useSuggestionPacking(taskId: string, locationCode: string | null) {
  return useQuery({
    queryKey: suggestionPackingKeys.detail(taskId, locationCode ?? ""),
    queryFn: ({ signal }) => getSuggestionPacking(taskId, locationCode ?? "", signal),
    enabled: locationCode !== null,
    staleTime: 0,
  });
}
