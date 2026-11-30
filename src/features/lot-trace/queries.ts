/** Truy xuất lô — query hooks. */

import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { QUERY_TIMES } from "@/lib/api/query-client";
import { createListQuery, createQueryKeys } from "@/lib/api/query-factory";

import { getLotTrace, listLotMovements, listLots } from "./api";

import type { LotListParams } from "./api";
import type { Lot } from "./types";

export const lotTraceKeys = {
  ...createQueryKeys<LotListParams>("lot-traces"),
  trace: (lotId: string, warehouseId: string | null) =>
    ["lot-traces", "detail", lotId, warehouseId] as const,
  movements: (lotId: string, warehouseId: string | null, page: number, size: number) =>
    ["lot-traces", "movements", lotId, warehouseId, page, size] as const,
};

export const useLots = createListQuery<Lot, LotListParams>(lotTraceKeys, listLots);

export function useLotTrace(lotId: string, warehouseId: string | null, enabled: boolean) {
  return useQuery({
    queryKey: lotTraceKeys.trace(lotId, warehouseId),
    queryFn: ({ signal }) => getLotTrace({ lotId, warehouseId: warehouseId ?? undefined }, signal),
    enabled,
    ...QUERY_TIMES.detail,
  });
}

export function useLotMovements(
  lotId: string,
  warehouseId: string | null,
  page: number,
  size: number,
  enabled: boolean,
) {
  return useQuery({
    queryKey: lotTraceKeys.movements(lotId, warehouseId, page, size),
    queryFn: ({ signal }) =>
      listLotMovements({ lotId, warehouseId: warehouseId ?? undefined, page, size }, signal),
    enabled,
    placeholderData: keepPreviousData,
    ...QUERY_TIMES.list,
  });
}
