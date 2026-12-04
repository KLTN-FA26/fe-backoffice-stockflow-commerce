import { useQuery } from "@tanstack/react-query";

import { MOVE_LIMITS, MOVE_QUERY_KEYS } from "@/constants/move";

import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { QUERY_TIMES } from "@/lib/api/query-client";

import { getBinSuggestions, getWarehouseLayout, searchCartonOptions } from "./api";
import { destinationCodes, suggestionLpns } from "./selectors";

export const moveKeys = {
  layout: (warehouseId: string) => [MOVE_QUERY_KEYS.layout, warehouseId] as const,
  // Dưới gốc thùng chung: chuyển / cách ly / cất hàng đổi chỗ trống của bin → gợi ý tự làm mới.
  binSuggestionsAll: () => [MOVE_QUERY_KEYS.stockPackage, MOVE_QUERY_KEYS.binSuggestions] as const,
  binSuggestions: (lpns: readonly string[]) => [...moveKeys.binSuggestionsAll(), lpns] as const,
  // Dưới gốc thùng chung: chuyển xong thì thùng đổi chỗ → lựa chọn tự làm mới
  cartonOptions: (warehouseId: string, q: string) =>
    [MOVE_QUERY_KEYS.stockPackage, "options", warehouseId, q] as const,
};

/**
 * Lựa chọn cho ô LPN của một dòng (chỉ hỏi khi ô đang mở). Gõ thì đợi ngừng gõ (debounce) rồi tìm theo một phần LPN;
 * lỗi / thiếu quyền chỉ làm danh sách rỗng — vẫn nhập tay được.
 */
export function useCartonOptions(warehouseId: string, search: string, enabled: boolean) {
  const q = useDebouncedValue(search.trim(), MOVE_LIMITS.suggestionsDebounceMs);
  const query = useQuery({
    queryKey: moveKeys.cartonOptions(warehouseId, q),
    queryFn: ({ signal }) => searchCartonOptions(warehouseId, q, signal),
    enabled,
    retry: false,
  });
  return {
    items: query.data?.items ?? [],
    total: query.data?.totalElements ?? 0,
    isLoading: query.isLoading,
  };
}

/**
 * Usable locations of the tab warehouse (docs 11 BR-03, BR-09: không khu tập kết), trừ vị trí hiện tại của các thùng
 * đang chọn — the move screen works in one warehouse (spec 2026-11-22), so the map is read straight by its id; any
 * failure just means no suggestions.
 */
export function useDestinationCodes(
  warehouseId: string,
  enabled: boolean,
  exclude: readonly string[],
) {
  const layout = useQuery({
    queryKey: moveKeys.layout(warehouseId),
    queryFn: ({ signal }) => getWarehouseLayout(warehouseId, signal),
    enabled,
    retry: false,
    ...QUERY_TIMES.master,
  });
  return { codes: destinationCodes(layout.data, exclude), isLoading: layout.isLoading };
}

/**
 * Bin gợi ý cho danh sách thùng (BE #412, docs 11 BR-10). Key = tập LPN đã chuẩn hoá + sắp xếp, đợi ngừng quét
 * (debounce) rồi mới hỏi; danh sách rỗng thì không gọi. Chỉ để tham khảo: lỗi không chặn gửi lệnh, không retry.
 */
export function useBinSuggestions(lpns: readonly string[]) {
  const key = suggestionLpns(lpns).join("\n");
  const settled = useDebouncedValue(key, MOVE_LIMITS.suggestionsDebounceMs);
  const asked = settled === "" ? [] : settled.split("\n");
  const query = useQuery({
    queryKey: moveKeys.binSuggestions(asked),
    queryFn: ({ signal }) => getBinSuggestions(asked, signal),
    enabled: asked.length > 0,
    retry: false,
  });
  // Đang chờ debounce cũng là "đang tải" — không hiện gợi ý của danh sách cũ như của danh sách mới.
  const waiting = key !== settled || (asked.length > 0 && query.isPending);
  return { data: key === "" ? undefined : query.data, isLoading: waiting, isError: query.isError };
}
