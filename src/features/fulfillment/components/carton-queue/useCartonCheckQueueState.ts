import { useCallback } from "react";
import { useRouter } from "next/navigation";
import { parseAsInteger, parseAsString, parseAsStringLiteral, useQueryState } from "nuqs";

import { STATION_LIST_LIMITS, STORAGE_KEYS, WORKSPACE_PATHS } from "@/constants";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { usePageConfig } from "@/hooks/use-page-config";
import { useRowHighlight } from "@/hooks/use-row-highlight";
import { useWorkspaceHref, useWorkspaceWarehouse } from "@/lib/workspace";
import { useCartonCheckQueue } from "@/features/fulfillment/carton-check-queries";
import { filterQueueOnPage } from "@/features/fulfillment/carton-check-selectors";

import {
  DEFAULT_QUEUE_CONFIG,
  QUEUE_STATUS_ALL,
  QUEUE_STATUS_VALUES,
  mergeQueueConfig,
} from "./constants";

import type { CartonCheckQueueRow } from "@/features/fulfillment/carton-check-types";

export type QueueEmptyState = "none" | "no-orders" | "no-match" | "invalid-page";

/**
 * State hàng chờ kiểm thùng — trang và trạng thái nằm trên URL (nuqs), số dòng / trang trong localStorage
 * (state-persistence.md); kho là kho của tab theo kho (spec 2026-11-22). BE `GET /fulfillment/packing-queue` nhận
 * `warehouseId` + `status` + `search` + `page` + `size`; không có sắp xếp (đơn vừa thao tác trước do BE quyết, mỗi bước
 * kiểm đẩy đơn lên đầu). Ô tìm chính `q` (mã task, số đơn, LPN / mã nhãn thùng) gửi BE sau debounce; lọc chữ trên header
 * cột (`orderQ` / `pickerQ` / `starterQ`) chỉ áp trên trang đang xem.
 * Trạng thái bỏ trống trên URL = Tất cả: gửi `status=ALL` (kể cả phiên đã kiểm xong).
 */
export function useCartonCheckQueueState(canRead: boolean) {
  const router = useRouter();
  const [page, setPage] = useQueryState("page", parseAsInteger.withDefault(1));
  const warehouseId = useWorkspaceWarehouse().id;
  const href = useWorkspaceHref();
  const [status, setStatus] = useQueryState("status", parseAsStringLiteral(QUEUE_STATUS_VALUES));
  // Lọc chữ trên header cột (mỗi cột một khoá URL) — BE không có tham số tìm → lọc trên trang đang xem
  const [orderQ, setOrderQ] = useQueryState("orderQ", parseAsString.withDefault(""));
  const [pickerQ, setPickerQ] = useQueryState("pickerQ", parseAsString.withDefault(""));
  const [starterQ, setStarterQ] = useQueryState("starterQ", parseAsString.withDefault(""));
  // Ô tìm chính — gửi BE `search` sau debounce
  const [q, setQParam] = useQueryState("q", parseAsString.withDefault(""));
  const debouncedQ = useDebouncedValue(q, STATION_LIST_LIMITS.searchDebounceMs);
  const { config, updateConfig } = usePageConfig(
    STORAGE_KEYS.adminPackingQueueConfig,
    DEFAULT_QUEUE_CONFIG,
    mergeQueueConfig,
  );
  const query = useCartonCheckQueue(
    {
      page: Math.max(0, page - 1),
      size: config.pageSize,
      warehouseId,
      status: status ?? QUEUE_STATUS_ALL,
      search: debouncedQ.trim() || undefined,
    },
    { enabled: canRead },
  );

  // Mở bằng nút của toast ("Kiểm thùng →") → làm nổi đơn vừa lấy xong (`?highlight=<taskId>`)
  const highlight = useRowHighlight(query.data !== undefined);

  const pageFilters = { order: orderQ, picker: pickerQ, starter: starterQ };
  const pageFiltered = Boolean(orderQ.trim() || pickerQ.trim() || starterQ.trim());
  const searched = q.trim() !== "";
  const filtered = !!status || pageFiltered || searched;
  const data = query.data;
  const rows = data ? filterQueueOnPage(data.items, pageFilters) : [];
  let emptyState: QueueEmptyState = "none";
  if (data && data.totalElements === 0) emptyState = filtered ? "no-match" : "no-orders";
  else if (data && data.items.length === 0) emptyState = "invalid-page";
  else if (data && rows.length === 0) emptyState = "no-match";
  // Đổi lọc → về trang 1 (data-table-mode-a §5)
  const textSetter = (set: (value: string | null) => unknown) => (value: string) => {
    void set(value || null);
    void setPage(1);
  };

  const navigateToDetail = useCallback(
    (row: CartonCheckQueueRow) => router.push(href(WORKSPACE_PATHS.packingTask(row.taskId))),
    [router, href],
  );

  return {
    canRead,
    query,
    highlight,
    config,
    emptyState,
    filtered,
    status,
    q,
    rows,
    pageFilters,
    pageFiltered,
    setQ: textSetter(setQParam),
    setOrderQ: textSetter(setOrderQ),
    setPickerQ: textSetter(setPickerQ),
    setStarterQ: textSetter(setStarterQ),
    /** Link trạm kiểm thùng của một task trong tab theo kho. */
    detailHref: (taskId: string) => href(WORKSPACE_PATHS.packingTask(taskId)),
    setPage,
    setStatus: (value: string) => {
      void setStatus(QUEUE_STATUS_VALUES.find((known) => known === value) ?? null);
      void setPage(1);
    },
    clearStatus: () => {
      void setStatus(null);
      void setPage(1);
    },
    clearFilters: () => {
      void setStatus(null);
      void setQParam(null);
      void setOrderQ(null);
      void setPickerQ(null);
      void setStarterQ(null);
      void setPage(1);
    },
    changePageSize: (pageSize: number) => {
      updateConfig((current) => ({ ...current, pageSize }));
      void setPage(1);
    },
    navigateToDetail,
  };
}

export type CartonCheckQueueState = ReturnType<typeof useCartonCheckQueueState>;
