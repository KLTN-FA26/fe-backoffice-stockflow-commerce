import { parseAsArrayOf, parseAsString, parseAsStringLiteral, useQueryStates } from "nuqs";

import { INVENTORY_LIMITS, STOCK_STATUSES } from "@/constants/inventory";

import { useDebouncedValue } from "@/hooks/use-debounced-value";

type StockStatus = (typeof STOCK_STATUSES)[number];
type Patch = Partial<{
  stockLpn: string | null;
  stockLocation: string | null;
  stockLot: string | null;
  stockStatus: StockStatus[] | null;
}>;

// Khoá URL riêng của bảng tồn theo vị trí và lô (state-persistence: lọc lên URL, F5 / gửi link giữ nguyên)
const PARSERS = {
  stockLpn: parseAsString.withDefault(""),
  stockLocation: parseAsString.withDefault(""),
  stockLot: parseAsString.withDefault(""),
  stockStatus: parseAsArrayOf(parseAsStringLiteral(STOCK_STATUSES)).withDefault([]),
};
const CLEARED: Patch = { stockLpn: null, stockLocation: null, stockLot: null, stockStatus: null };

/**
 * Lọc trên header của bảng "Tồn theo vị trí và lô" (backoffice-erp-ui A5). Vị trí / lô / trạng thái là tham số BE
 * (`GET /inventory/warehouses/{id}/stock-items?location=&lot=&status=`) — chữ debounce 300ms; LPN do FE ghép nên chỉ lọc
 * trong trang đã tải (`lpn`, không gửi BE). Đổi lọc → `onChange` để bảng về trang 1.
 */
export function useStockItemFilters(onChange: () => void) {
  const [state, setState] = useQueryStates(PARSERS);
  const location = useDebouncedValue(state.stockLocation, INVENTORY_LIMITS.searchDebounceMs);
  const lot = useDebouncedValue(state.stockLot, INVENTORY_LIMITS.searchDebounceMs);
  const set = (patch: Patch) => {
    void setState(patch);
    onChange();
  };
  return {
    state,
    params: {
      location: location.trim() || undefined,
      lot: lot.trim() || undefined,
      status: state.stockStatus.length ? [...state.stockStatus] : undefined,
    },
    hasFilters:
      [state.stockLpn, state.stockLocation, state.stockLot].some((v) => v.trim() !== "") ||
      state.stockStatus.length > 0,
    setLpn: (value: string) => set({ stockLpn: value || null }),
    setLocation: (value: string) => set({ stockLocation: value || null }),
    setLot: (value: string) => set({ stockLot: value || null }),
    toggleStatus: (value: StockStatus) =>
      set({
        stockStatus: state.stockStatus.includes(value)
          ? state.stockStatus.filter((s) => s !== value)
          : [...state.stockStatus, value],
      }),
    clearStatus: () => set({ stockStatus: null }),
    reset: () => set(CLEARED),
  };
}

export type StockItemFilters = ReturnType<typeof useStockItemFilters>;
