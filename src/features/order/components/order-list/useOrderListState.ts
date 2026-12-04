import { useCallback } from "react";
import { useRouter } from "next/navigation";

import { ADMIN_ROUTES, STORAGE_KEYS } from "@/constants";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { usePageConfig } from "@/hooks/use-page-config";
import { useUrlFilters } from "@/hooks/use-url-filters";
import { textIncludes } from "@/lib/text-match";

import { useOrders } from "../../queries";

import { useOrderExtraFilters } from "./useOrderExtraFilters";

import {
  DEFAULT_COLUMNS,
  DEFAULT_CONFIG,
  FILTERABLE_STATUSES,
  SERVER_SORT_FIELDS,
  mergeStoredConfig,
} from "./constants";

import type { Order, OrderStatus } from "../../types";
import type { OrderPageConfig, ServerSortField } from "./constants";

type SortDir = "asc" | "desc";

export type OrderListEmptyState = "none" | "no-orders" | "no-results" | "invalid-page";

function isSortField(value: string): value is ServerSortField {
  return (SERVER_SORT_FIELDS as readonly string[]).includes(value);
}

/** URL `sort=placedAt,desc` → state cho DataTable.serverSorting. */
function parseSort(raw: string): { key: ServerSortField | null; direction: SortDir } {
  const [key = "", dir] = raw.split(",");
  return { key: isSortField(key) ? key : null, direction: dir === "desc" ? "desc" : "asc" };
}

/**
 * State trang danh sách đơn — filter/search/status/sort/page trên URL (nuqs), cột + số dòng
 * trong localStorage (state-persistence.md). Phân trang/lọc/sắp xếp phía server, như NCC.
 */
export function useOrderListState(canRead = true) {
  const router = useRouter();
  const filters = useUrlFilters(FILTERABLE_STATUSES);
  const { config, updateConfig } = usePageConfig<OrderPageConfig>(
    STORAGE_KEYS.adminOrdersConfig,
    DEFAULT_CONFIG,
    mergeStoredConfig,
  );
  const extra = useOrderExtraFilters(() => void filters.setPage(1));
  const sort = parseSort(filters.sort);
  // Lọc chữ trên header cột: BE chỉ có một `search` (mã đơn / người liên hệ / người nhận / SĐT) — ô tìm chính ưu tiên;
  // trống thì gửi chữ của ô lọc cột để BE thu hẹp, rồi FE lọc đúng cột trên trang đang xem (`rowMatches`).
  const numberText = useDebouncedValue(extra.numberText, 300).trim();
  const recipientText = useDebouncedValue(extra.recipientText, 300).trim();
  const query = useOrders(
    {
      // URL đánh số trang từ 1, BE PageResponse từ 0
      page: Math.max(0, filters.page - 1),
      size: config.pageSize,
      search: filters.debouncedQ.trim() || numberText || recipientText || undefined,
      status: filters.status,
      ...extra.params,
      sort: sort.key ? `${sort.key},${sort.direction}` : undefined,
    },
    { enabled: canRead },
  );

  const hasFilters = filters.q.trim() !== "" || filters.status.length > 0 || extra.active;
  const page = query.data;
  const emptyState: OrderListEmptyState = !page
    ? "none"
    : page.totalElements === 0
      ? hasFilters
        ? "no-results"
        : "no-orders"
      : page.items.length === 0
        ? "invalid-page"
        : "none";

  /** Dòng khớp lọc chữ của header cột (chỉ xét trang đang xem). */
  const totalFrom = extra.totalFrom === "" ? null : Number(extra.totalFrom);
  const totalTo = extra.totalTo === "" ? null : Number(extra.totalTo);
  const rowMatches = (order: Order) =>
    // Đơn không kèm tổng (người đọc không xem tiền) không khớp khi đã lọc theo tổng
    (totalFrom === null || (order.totalAmount !== null && order.totalAmount >= totalFrom)) &&
    (totalTo === null || (order.totalAmount !== null && order.totalAmount <= totalTo)) &&
    textIncludes(order.orderNumber, numberText) &&
    (textIncludes(order.recipientName, recipientText) ||
      textIncludes(order.recipientPhone, recipientText));

  const navigateToDetail = useCallback(
    (order: Order) => router.push(ADMIN_ROUTES.orders.detail(order.orderId)),
    [router],
  );

  const toggleStatus = (status: OrderStatus) =>
    filters.setStatus(
      filters.status.includes(status)
        ? filters.status.filter((x) => x !== status)
        : [...filters.status, status],
    );

  const toggleColumn = (column: string) => {
    if (column === "actions") return;
    updateConfig((c) => {
      const next = c.visibleColumns.includes(column)
        ? c.visibleColumns.filter((x) => x !== column)
        : [...c.visibleColumns, column];
      return { ...c, visibleColumns: next.includes("actions") ? next : [...next, "actions"] };
    });
  };

  const changeSort = (key: string, direction: SortDir) => {
    if (!isSortField(key)) return;
    void filters.setSort(`${key},${direction}`);
    void filters.setPage(1);
  };

  const changePageSize = (pageSize: number) => {
    updateConfig((c) => ({ ...c, pageSize }));
    void filters.setPage(1);
  };

  /** Bỏ mọi bộ lọc dữ liệu (search, trạng thái, khách, ngày) — giữ cột/sort. */
  const clearFilters = () => {
    filters.reset();
    extra.reset();
  };

  const resetAll = () => {
    updateConfig(() => DEFAULT_CONFIG);
    clearFilters();
  };

  const visibleColumnCount = config.visibleColumns.filter((c) => c !== "actions").length;

  return {
    canRead,
    query,
    config,
    filters,
    extra,
    sort,
    hasFilters,
    emptyState,
    rowMatches,
    /** Có lọc chỉ chạy ở FE → chú thích bảng nói rõ phạm vi. */
    pageFiltered:
      numberText !== "" || recipientText !== "" || extra.totalFrom !== "" || extra.totalTo !== "",
    visibleColumnCount,
    hasColumnConfig: visibleColumnCount !== DEFAULT_COLUMNS.length - 1,
    updateConfig,
    navigateToDetail,
    toggleStatus,
    toggleColumn,
    changeSort,
    changePageSize,
    clearFilters,
    resetAll,
  };
}

export type OrderListState = ReturnType<typeof useOrderListState>;
