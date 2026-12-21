/** Báo cáo biên — query hooks. */

import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { createListQuery, createQueryKeys } from "@/lib/api/query-factory";
import { QUERY_TIMES } from "@/lib/api/query-client";

import { getMarginSummary, listMarginRows } from "./api";

import type { MarginRowsParams, MarginSummaryParams } from "./api";
import type { MarginRow, MarginRowsPage } from "./types";

export const marginRowKeys = createQueryKeys<MarginRowsParams>("margin-report-rows");
export const marginSummaryKeys = createQueryKeys<MarginSummaryParams>("margin-report-summary");

export const useMarginRows = createListQuery<MarginRow, MarginRowsParams, MarginRowsPage>(
  marginRowKeys,
  listMarginRows,
);

/** Số tổng của bộ lọc; giữ số cũ khi đổi lọc (không nháy trống). */
export function useMarginSummary(params: MarginSummaryParams, enabled: boolean) {
  return useQuery({
    queryKey: marginSummaryKeys.list(params),
    queryFn: ({ signal }) => getMarginSummary(params, signal),
    placeholderData: keepPreviousData,
    enabled,
    ...QUERY_TIMES.list,
  });
}
