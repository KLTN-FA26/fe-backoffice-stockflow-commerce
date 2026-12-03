import { parseAsInteger, parseAsString, parseAsStringLiteral, useQueryStates } from "nuqs";

import {
  CARTON_FILTER_STATUSES,
  CARTON_LIST_LIMITS,
  CARTON_SEARCH_MIN,
  CARTON_SORTS,
} from "@/constants";
import { INVENTORY_SORT_DIRECTIONS, STOCK_STATUSES } from "@/constants/inventory";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useOptionalWorkspaceWarehouse } from "@/lib/workspace";

import type { CartonListParams } from "@/features/inventory/carton-schemas";

const PARSERS = {
  q: parseAsString.withDefault(""),
  warehouse: parseAsString,
  sku: parseAsString.withDefault(""),
  location: parseAsString.withDefault(""),
  lot: parseAsString.withDefault(""),
  stockStatus: parseAsStringLiteral(STOCK_STATUSES),
  // Vắng = mặc định của BE: thùng còn sống (RECEIVING, IN_STOCK)
  status: parseAsStringLiteral(CARTON_FILTER_STATUSES),
  sort: parseAsStringLiteral(CARTON_SORTS),
  dir: parseAsStringLiteral(INVENTORY_SORT_DIRECTIONS),
  // Trang hiển thị từ 1 trên URL; BE trang từ 0
  page: parseAsInteger.withDefault(1),
};

type State = ReturnType<typeof useQueryStates<typeof PARSERS>>[0];
export type CartonFilterPatch = Partial<Omit<State, "page">>;

const CLEARED = {
  q: null,
  warehouse: null,
  sku: null,
  location: null,
  lot: null,
  stockStatus: null,
  status: null,
  sort: null,
  dir: null,
  page: null,
};

/**
 * Bộ lọc màn Thùng hàng trên URL (state-persistence). Mọi lọc đều là tham số BE (docs 20 §4.1, BE #454) — search và
 * lọc chữ debounce 300ms trước khi thành tham số, đổi lọc → về trang 1. Sort / trang không tính là "đang lọc".
 */
export function useCartonFilters(pageSize: number) {
  const [state, setState] = useQueryStates(PARSERS);
  const workspace = useOptionalWorkspaceWarehouse();
  const delay = CARTON_LIST_LIMITS.searchDebounceMs;
  const q = useDebouncedValue(state.q, delay);
  const sku = useDebouncedValue(state.sku, delay);
  const location = useDebouncedValue(state.location, delay);
  const lot = useDebouncedValue(state.lot, delay);
  const page = Math.max(0, state.page - 1);
  const params: CartonListParams = {
    page,
    size: pageSize,
    q,
    // Trong tab "Kho": luôn chỉ thùng của kho đó, bỏ qua `?warehouse=` trên link
    warehouseId: workspace?.id ?? state.warehouse ?? undefined,
    sku,
    location,
    lotNumber: lot,
    status: state.status ? [state.status] : undefined,
    stockStatus: state.stockStatus ? [state.stockStatus] : undefined,
    sort: state.sort ?? undefined,
    direction: state.dir ?? undefined,
  };
  const hasColumnSearch = [state.sku, state.location, state.lot].some((v) => v.trim() !== "");
  // q ngắn hơn CARTON_SEARCH_MIN không được gửi (cartonListInput bỏ) → không tính là đang lọc
  const hasSearch = state.q.trim().length >= CARTON_SEARCH_MIN;
  const hasFilters =
    hasSearch ||
    hasColumnSearch ||
    (!workspace && state.warehouse !== null) ||
    state.stockStatus !== null ||
    state.status !== null;
  return {
    state,
    params,
    page,
    hasSearch,
    hasColumnSearch,
    hasFilters,
    set: (patch: CartonFilterPatch) => void setState({ ...patch, page: null }),
    setPage: (next: number) => void setState({ page: next <= 0 ? null : next + 1 }),
    reset: () => void setState(CLEARED),
  };
}

export type CartonFiltersState = ReturnType<typeof useCartonFilters>;
