"use client";

import { useQuery } from "@tanstack/react-query";

import { QUERY_TIMES } from "@/lib/api/query-client";

import { listOutcomeCorrections } from "./outcome-evidence-api";
import { shipmentKeys } from "./queries";

/**
 * Lịch sử sửa tay kết quả giao kèm file bằng chứng của lô (✅ chốt lại 04/12/2026). Khoá dưới `shipmentKeys.all`: lệnh
 * sửa kết quả làm mới lô thì làm mới cả danh sách này.
 */
export function useOutcomeCorrections(shipmentId: string) {
  return useQuery({
    queryKey: [...shipmentKeys.all, "outcome-corrections", shipmentId],
    queryFn: ({ signal }) => listOutcomeCorrections(shipmentId, signal),
    enabled: !!shipmentId,
    ...QUERY_TIMES.detail,
  });
}
