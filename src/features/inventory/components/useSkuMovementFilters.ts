import { parseAsArrayOf, parseAsString, parseAsStringLiteral, useQueryStates } from "nuqs";

import { INVENTORY_LIMITS, STOCK_MOVEMENT_TYPES, STOCK_STATUSES } from "@/constants/inventory";

import { useDebouncedValue } from "@/hooks/use-debounced-value";

import type { StockMovement } from "../types";

type MovementType = (typeof STOCK_MOVEMENT_TYPES)[number];
type StockStatus = (typeof STOCK_STATUSES)[number];
type Patch = Partial<{
  moveLpn: string | null;
  moveLocation: string | null;
  moveType: MovementType | null;
  moveStatus: StockStatus[] | null;
}>;

// Khoá URL riêng của tab "Biến động gần đây" (state-persistence: lọc lên URL)
const PARSERS = {
  moveLpn: parseAsString.withDefault(""),
  moveLocation: parseAsString.withDefault(""),
  moveType: parseAsStringLiteral(STOCK_MOVEMENT_TYPES),
  moveStatus: parseAsArrayOf(parseAsStringLiteral(STOCK_STATUSES)).withDefault([]),
};
const CLEARED: Patch = { moveLpn: null, moveLocation: null, moveType: null, moveStatus: null };

/**
 * Lọc trên header sổ kho của một SKU (backoffice-erp-ui A5). LPN / vị trí / loại là tham số BE `GET /inventory/movements`
 * (`lpn` khớp phía đi hoặc đến — BE #460; `location` khớp đúng một mã). BE không lọc trạng thái → trạng thái chỉ lọc
 * trang đã tải (`matches`, khớp trạng thái trước hoặc sau của dòng). Chữ debounce; đổi lọc → `onChange` về trang 1.
 */
export function useSkuMovementFilters(onChange: () => void) {
  const [state, setState] = useQueryStates(PARSERS);
  const lpn = useDebouncedValue(state.moveLpn, INVENTORY_LIMITS.searchDebounceMs);
  const location = useDebouncedValue(state.moveLocation, INVENTORY_LIMITS.searchDebounceMs);
  const set = (patch: Patch) => {
    void setState(patch);
    onChange();
  };
  return {
    state,
    params: {
      lpn: lpn.trim() || undefined,
      location: location.trim().toUpperCase() || undefined,
      type: state.moveType ?? undefined,
    },
    hasFilters:
      state.moveLpn.trim() !== "" ||
      state.moveLocation.trim() !== "" ||
      state.moveType !== null ||
      state.moveStatus.length > 0,
    /** Đang lọc trạng thái — chỉ trong trang đang xem (bảng ghi rõ phạm vi). */
    statusPageOnly: state.moveStatus.length > 0,
    matches: (row: StockMovement) =>
      state.moveStatus.length === 0 ||
      state.moveStatus.some((status) => status === row.status || status === row.toStatus),
    setLpn: (value: string) => set({ moveLpn: value || null }),
    setLocation: (value: string) => set({ moveLocation: value || null }),
    setType: (value: string | null) =>
      set({ moveType: STOCK_MOVEMENT_TYPES.find((type) => type === value) ?? null }),
    toggleStatus: (value: string) => {
      const status = STOCK_STATUSES.find((s) => s === value);
      if (!status) return;
      set({
        moveStatus: state.moveStatus.includes(status)
          ? state.moveStatus.filter((s) => s !== status)
          : [...state.moveStatus, status],
      });
    },
    clearStatus: () => set({ moveStatus: null }),
    reset: () => set(CLEARED),
  };
}

export type SkuMovementFilters = ReturnType<typeof useSkuMovementFilters>;
