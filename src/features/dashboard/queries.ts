import { useQuery } from "@tanstack/react-query";

import { DASHBOARD_QUERY_KEYS } from "@/constants/dashboard";

import { QUERY_TIMES } from "@/lib/api/query-client";

import { fetchCount } from "./api";
import { workQueueRequestParams } from "./work-queue-row";

import type { CountSource } from "./types";
import type { WorkQueueRow } from "./work-queue-row";

export const dashboardKeys = {
  count: (source: CountSource) => [DASHBOARD_QUERY_KEYS.count, source] as const,
  /** Một hàng việc = một lệnh đếm BE: khoá theo endpoint + đúng tham số gửi đi (hai bộ dùng chung hàng thì dùng chung số). */
  workRow: (row: WorkQueueRow) =>
    [DASHBOARD_QUERY_KEYS.count, "work-queue", row.path, workQueueRequestParams(row)] as const,
};

export function useKpiCount(source: CountSource, enabled: boolean) {
  return useQuery({
    queryKey: dashboardKeys.count(source),
    queryFn: ({ signal }) => fetchCount(source, signal),
    enabled,
    ...QUERY_TIMES.dashboard,
  });
}
