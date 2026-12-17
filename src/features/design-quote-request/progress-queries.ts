import { useQuery } from "@tanstack/react-query";

import { QUERY_TIMES } from "@/lib/api/query-client";

import { getQuoteRequestProgress } from "./progress-api";
import { projectQuoteRequestKeys } from "./queries";

/**
 * Khoá nằm dưới `projectQuoteRequestKeys.all` nên đóng / lập báo giá từ yêu cầu
 * làm mới luôn tiến độ.
 */
export const quoteRequestProgressKey = (requestId: string) =>
  [...projectQuoteRequestKeys.all, "progress", requestId] as const;

export function useQuoteRequestProgress(requestId: string, enabled = true) {
  return useQuery({
    queryKey: quoteRequestProgressKey(requestId),
    queryFn: ({ signal }) => getQuoteRequestProgress(requestId, signal),
    enabled,
    ...QUERY_TIMES.detail,
  });
}
