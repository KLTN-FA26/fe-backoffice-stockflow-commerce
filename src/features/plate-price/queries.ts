import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { PLATE_PRICE_KEYS as K } from "@/constants/plate-price";

import { QUERY_TIMES } from "@/lib/api/query-client";

import { getPlatePriceChanges, getPlatePrices } from "./api";
import { beingPriced } from "./selectors";

export const platePriceKeys = {
  all: [K.root] as const,
  list: () => [K.root, K.list] as const,
  changes: (page: number, size: number) => [K.root, K.changes, page, size] as const,
};

/** The BE prices the waiting plate sets just after a save, in a step of its own: the list is read again until it has. */
const FOLLOW_UP_MS = 3_000;

export const usePlatePrices = () =>
  useQuery({
    queryKey: platePriceKeys.list(),
    queryFn: ({ signal }) => getPlatePrices(signal),
    refetchInterval: (query) =>
      query.state.data && beingPriced(query.state.data) ? FOLLOW_UP_MS : false,
    ...QUERY_TIMES.detail,
  });

export const usePlatePriceChanges = (page: number, size: number) =>
  useQuery({
    queryKey: platePriceKeys.changes(page, size),
    queryFn: ({ signal }) => getPlatePriceChanges(page, size, signal),
    placeholderData: keepPreviousData,
    ...QUERY_TIMES.list,
  });
