import { parseAsArrayOf, parseAsString, parseAsStringLiteral, useQueryStates } from "nuqs";

import { PUTAWAY_LIMITS, PUTAWAY_SOURCES, PUTAWAY_TASK_STATUSES } from "@/constants";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useWorkspaceWarehouse } from "@/lib/workspace";

import type { ListPutawayParams } from "@/features/putaway/api";
import type { PutawayColumnFilters, PutawayTextFilters } from "@/features/putaway/selectors";

const PARSERS = {
  receipt: parseAsString,
  // Lọc chữ — chỉ lọc phía FE trên dòng đã tải, KHÔNG gửi BE (BE không có tìm kiếm; gõ chữ không gọi lại API). Một ô tìm duy nhất (S01-5).
  q: parseAsString.withDefault(""),
  // Lọc trên header cột — cũng chỉ lọc dòng đã tải; mỗi cột một khoá URL, không ghi đè ô tìm chính
  pLpn: parseAsString.withDefault(""),
  pSku: parseAsString.withDefault(""),
  pLot: parseAsString.withDefault(""),
  pLoc: parseAsString.withDefault(""),
  pSource: parseAsArrayOf(parseAsStringLiteral(PUTAWAY_SOURCES)).withDefault([]),
  pStatus: parseAsArrayOf(parseAsStringLiteral(PUTAWAY_TASK_STATUSES)).withDefault([]),
};

const CLEARED_COLUMNS = {
  pLpn: null,
  pSku: null,
  pLot: null,
  pLoc: null,
  pSource: null,
  pStatus: null,
};
const CLEARED = { receipt: null, q: null, ...CLEARED_COLUMNS };

/**
 * Bộ lọc màn cất hàng trên URL (state-persistence: người khác mở link thấy cùng thứ). BE bắt buộc kho hoặc phiếu nhập
 * (docs 05 §4.2 "theo kho hoặc theo phiếu"): kho là kho của tab (đường dẫn), `?receipt=` (từ phiếu nhận) thắng kho.
 */
export function usePutawayFilters() {
  const [filters, setFilters] = useQueryStates(PARSERS);
  const warehouseId = useWorkspaceWarehouse().id;
  const params: ListPutawayParams = filters.receipt
    ? { receiptId: filters.receipt }
    : { warehouseId };
  const debouncedQ = useDebouncedValue(filters.q, PUTAWAY_LIMITS.searchDebounceMs);
  const text: PutawayTextFilters = {
    q: debouncedQ,
  };
  const columnFilters: PutawayColumnFilters = {
    lpn: filters.pLpn,
    sku: filters.pSku,
    lot: filters.pLot,
    location: filters.pLoc,
    source: filters.pSource,
    status: filters.pStatus,
  };
  const hasColumnText = [filters.pLpn, filters.pSku, filters.pLot, filters.pLoc].some(
    (value) => value.trim() !== "",
  );
  const hasColumnFilters =
    hasColumnText || filters.pSource.length > 0 || filters.pStatus.length > 0;
  const hasFilters = filters.receipt !== null || filters.q.trim() !== "" || hasColumnFilters;
  return {
    filters,
    warehouseId,
    params,
    text,
    columnFilters,
    hasColumnText,
    hasTextFilter: filters.q.trim() !== "",
    hasFilters,
    set: (patch: Partial<typeof filters>) => void setFilters(patch),
    clearText: () => void setFilters({ q: null, ...CLEARED_COLUMNS }),
    reset: () => void setFilters(CLEARED),
  };
}

export type PutawayFiltersState = ReturnType<typeof usePutawayFilters>;
