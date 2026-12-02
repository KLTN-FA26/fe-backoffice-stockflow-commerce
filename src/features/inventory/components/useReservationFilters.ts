import { parseAsArrayOf, parseAsString, parseAsStringLiteral, useQueryStates } from "nuqs";

import { RESERVATION_STATUSES } from "@/constants/inventory";

import { textIncludes } from "@/lib/text-match";

import type { StockReservation } from "../types";

type ReservationStatus = (typeof RESERVATION_STATUSES)[number];
type Patch = Partial<{
  holdOrder: string | null;
  holdLocation: string | null;
  holdLot: string | null;
  holdStatus: ReservationStatus[] | null;
}>;

// Khoá URL riêng của bảng giữ chỗ (state-persistence: lọc lên URL, F5 / gửi link giữ nguyên)
const PARSERS = {
  holdOrder: parseAsString.withDefault(""),
  holdLocation: parseAsString.withDefault(""),
  holdLot: parseAsString.withDefault(""),
  holdStatus: parseAsArrayOf(parseAsStringLiteral(RESERVATION_STATUSES)).withDefault([]),
};
const CLEARED: Patch = { holdOrder: null, holdLocation: null, holdLot: null, holdStatus: null };

/**
 * Lọc trên header bảng giữ chỗ (backoffice-erp-ui A5). Trạng thái là tham số BE (`GET /inventory/reservations?status=`);
 * BE không lọc theo số đơn / vị trí / lô → ba ô chữ chỉ lọc trang đã tải (`matches`), không gửi BE. Đổi lọc → `onChange`
 * để bảng về trang 1.
 */
export function useReservationFilters(onChange: () => void) {
  const [state, setState] = useQueryStates(PARSERS);
  const set = (patch: Patch) => {
    void setState(patch);
    onChange();
  };
  const pageOnly = [state.holdOrder, state.holdLocation, state.holdLot].some(
    (v) => v.trim() !== "",
  );
  return {
    state,
    status: state.holdStatus.length ? [...state.holdStatus] : undefined,
    /** Có lọc chữ — chỉ trong trang đang xem (bảng ghi rõ phạm vi). */
    pageOnly,
    hasFilters: pageOnly || state.holdStatus.length > 0,
    matches: (hold: StockReservation) =>
      textIncludes(hold.orderNumber, state.holdOrder) &&
      textIncludes(hold.locationCode, state.holdLocation) &&
      textIncludes(hold.lotNumber, state.holdLot),
    setOrder: (value: string) => set({ holdOrder: value || null }),
    setLocation: (value: string) => set({ holdLocation: value || null }),
    setLot: (value: string) => set({ holdLot: value || null }),
    toggleStatus: (value: ReservationStatus) =>
      set({
        holdStatus: state.holdStatus.includes(value)
          ? state.holdStatus.filter((s) => s !== value)
          : [...state.holdStatus, value],
      }),
    clearStatus: () => set({ holdStatus: null }),
    reset: () => set(CLEARED),
  };
}

export type ReservationFilters = ReturnType<typeof useReservationFilters>;
