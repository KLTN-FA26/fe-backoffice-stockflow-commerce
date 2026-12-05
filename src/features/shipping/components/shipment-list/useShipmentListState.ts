import { useCallback } from "react";
import { useRouter } from "next/navigation";
import { parseAsInteger, parseAsString, parseAsStringLiteral, useQueryState } from "nuqs";

import { ADMIN_ROUTES, STORAGE_KEYS } from "@/constants";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { usePageConfig } from "@/hooks/use-page-config";
import { useRowHighlight } from "@/hooks/use-row-highlight";
import { useShipments } from "@/features/shipping/queries";

import {
  DEFAULT_COLUMNS,
  DEFAULT_CONFIG,
  DEFAULT_STATUS_FILTER,
  LOCKED_COLUMNS,
  SHIPMENT_STATUS_FILTERS,
  mergeStoredConfig,
} from "./constants";

import type { ShipmentRow } from "@/features/shipping/types";

export type ShipmentListEmptyState = "none" | "no-shipments" | "no-results" | "invalid-page";

/**
 * State danh sách lô giao — trang, tìm kiếm, trạng thái, kho, hãng nằm trên URL (nuqs), số dòng /
 * trang trong localStorage (state-persistence.md). BE nhận MỘT trạng thái; mặc định Tất cả (không gửi status).
 */
export function useShipmentListState(canRead: boolean) {
  const router = useRouter();
  const [page, setPage] = useQueryState("page", parseAsInteger.withDefault(1));
  const [q, setQ] = useQueryState("q", parseAsString.withDefault(""));
  const [status, setStatus] = useQueryState(
    "status",
    parseAsStringLiteral(SHIPMENT_STATUS_FILTERS).withDefault(DEFAULT_STATUS_FILTER),
  );
  const [warehouseId, setWarehouseId] = useQueryState("warehouse", parseAsString.withDefault(""));
  const [carrierId, setCarrierId] = useQueryState("carrier", parseAsString.withDefault(""));
  const debouncedQ = useDebouncedValue(q, 300);
  const { config, updateConfig } = usePageConfig(
    STORAGE_KEYS.adminShipmentsConfig,
    DEFAULT_CONFIG,
    mergeStoredConfig,
  );
  const query = useShipments(
    {
      page: Math.max(0, page - 1),
      size: config.pageSize,
      search: debouncedQ,
      status: status === "ALL" ? undefined : status,
      warehouseId: warehouseId || undefined,
      carrierId: carrierId || undefined,
    },
    { enabled: canRead },
  );

  // Mở bằng nút của toast (`?highlight=<id>`) → làm nổi dòng vừa tạo / vừa chạm tới
  const highlight = useRowHighlight(query.data !== undefined);

  const hasFilters =
    q.trim() !== "" || status !== DEFAULT_STATUS_FILTER || warehouseId !== "" || carrierId !== "";
  // Empty state theo tham số của dữ liệu đang hiện (search sau debounce)
  const dataFiltered =
    debouncedQ.trim() !== "" || status !== DEFAULT_STATUS_FILTER || !!warehouseId || !!carrierId;
  const data = query.data;
  let emptyState: ShipmentListEmptyState = "none";
  if (data && data.totalElements === 0) emptyState = dataFiltered ? "no-results" : "no-shipments";
  else if (data && data.items.length === 0) emptyState = "invalid-page";

  const navigateToShipment = useCallback(
    (row: ShipmentRow) => router.push(ADMIN_ROUTES.shipments.detail(row.shipmentId)),
    [router],
  );

  /** Bật / tắt một cột; cột khoá (mã lô giao, thao tác) không đổi được. */
  const toggleColumn = (column: string) => {
    if (LOCKED_COLUMNS.includes(column)) return;
    updateConfig((current) => {
      const next = current.visibleColumns.includes(column)
        ? current.visibleColumns.filter((c) => c !== column)
        : [...current.visibleColumns, column];
      return { ...current, visibleColumns: DEFAULT_COLUMNS.filter((c) => next.includes(c)) };
    });
  };
  const resetColumns = () =>
    updateConfig((current) => ({ ...current, visibleColumns: DEFAULT_COLUMNS }));
  const hasColumnConfig = DEFAULT_COLUMNS.some((c) => !config.visibleColumns.includes(c));

  /** Đổi bộ lọc → về trang 1. */
  const filter = <T>(setter: (value: T) => unknown) => {
    return (value: T) => {
      void setter(value);
      void setPage(1);
    };
  };

  const clearFilters = () => {
    void setQ(null);
    void setStatus(null);
    void setWarehouseId(null);
    void setCarrierId(null);
    void setPage(1);
  };

  return {
    canRead,
    query,
    highlight,
    config,
    page,
    q,
    status,
    warehouseId,
    carrierId,
    hasFilters,
    hasColumnConfig,
    visibleColumnCount: config.visibleColumns.length,
    emptyState,
    toggleColumn,
    resetColumns,
    setPage: (value: number) => void setPage(value),
    setQ: filter((value: string) => setQ(value)),
    setStatus: filter((value: string) =>
      setStatus(SHIPMENT_STATUS_FILTERS.find((known) => known === value) ?? DEFAULT_STATUS_FILTER),
    ),
    setWarehouseId: filter((value: string) => setWarehouseId(value || null)),
    setCarrierId: filter((value: string) => setCarrierId(value || null)),
    navigateToShipment,
    changePageSize: (pageSize: number) => {
      updateConfig((current) => ({ ...current, pageSize }));
      void setPage(1);
    },
    clearFilters,
    /** Bỏ mọi bộ lọc và trả các cột về mặc định. */
    resetAll: () => {
      clearFilters();
      resetColumns();
    },
  };
}

export type ShipmentListState = ReturnType<typeof useShipmentListState>;
