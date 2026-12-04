import { useMemo } from "react";
import { parseAsInteger, parseAsString, parseAsStringLiteral, useQueryState } from "nuqs";

import { STORAGE_KEYS, VEHICLE_TYPE_LIMITS } from "@/constants";
import { useColumnVisibility } from "@/hooks/use-column-visibility";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { usePageConfig } from "@/hooks/use-page-config";
import { useVehicleTypes } from "@/features/vehicle-type/queries";
import { sortVehicleTypeRows } from "@/features/vehicle-type/selectors";

import {
  DEFAULT_CONFIG,
  DEFAULT_VEHICLE_TYPE_COLUMNS,
  LOCKED_VEHICLE_TYPE_COLUMNS,
  mergeStoredConfig,
  VEHICLE_TYPE_COLUMN_KEYS,
  VEHICLE_TYPE_STATUS_FILTERS,
} from "./constants";

export type VehicleTypeListEmptyState = "none" | "no-data" | "no-results" | "invalid-page";

/**
 * State danh sách loại xe — trang, tìm kiếm, trạng thái trên URL; số dòng / trang và cột đang hiện ở localStorage.
 * Danh mục nhỏ: tải MỘT lần cả danh mục (tìm / trạng thái vẫn do BE lọc), sắp theo loại phương tiện rồi tải trọng và
 * phân trang ở FE — BE không sắp theo hai trường đó nên sắp từng trang sẽ sai thứ tự khi danh mục dài hơn một trang.
 * `page` là bản trang đã cắt, cùng dạng `PageResponse` mà bảng phân trang dùng.
 */
export function useVehicleTypeListState(canRead: boolean) {
  const [page, setPage] = useQueryState("page", parseAsInteger.withDefault(1));
  const [q, setQ] = useQueryState("q", parseAsString.withDefault(""));
  const [status, setStatus] = useQueryState(
    "status",
    parseAsStringLiteral(VEHICLE_TYPE_STATUS_FILTERS).withDefault("ALL"),
  );
  const debouncedQ = useDebouncedValue(q, 300);
  const { config, updateConfig } = usePageConfig(
    STORAGE_KEYS.adminVehicleTypesConfig,
    DEFAULT_CONFIG,
    mergeStoredConfig,
  );
  const columns = useColumnVisibility(
    STORAGE_KEYS.adminVehicleTypesColumns,
    VEHICLE_TYPE_COLUMN_KEYS,
    { defaults: DEFAULT_VEHICLE_TYPE_COLUMNS, locked: LOCKED_VEHICLE_TYPE_COLUMNS },
  );
  const query = useVehicleTypes(
    {
      page: 0,
      size: VEHICLE_TYPE_LIMITS.listAllSize,
      search: debouncedQ,
      status: status === "ALL" ? undefined : status,
    },
    { enabled: canRead },
  );
  const sorted = useMemo(
    () => (query.data ? sortVehicleTypeRows(query.data.items) : undefined),
    [query.data],
  );
  const size = config.pageSize;
  const pageIndex = Math.max(0, page - 1);
  const paged = sorted && {
    items: sorted.slice(pageIndex * size, (pageIndex + 1) * size),
    page: pageIndex,
    size,
    totalElements: sorted.length,
    totalPages: Math.max(1, Math.ceil(sorted.length / size)),
    hasNext: (pageIndex + 1) * size < sorted.length,
    hasPrevious: pageIndex > 0,
  };

  const hasFilters = q.trim() !== "" || status !== "ALL";
  // Empty state theo tham số của dữ liệu đang hiện (search sau debounce)
  const dataFiltered = debouncedQ.trim() !== "" || status !== "ALL";
  let emptyState: VehicleTypeListEmptyState = "none";
  if (paged && paged.totalElements === 0) emptyState = dataFiltered ? "no-results" : "no-data";
  else if (paged && paged.items.length === 0) emptyState = "invalid-page";

  const filter = <T>(setter: (value: T) => unknown) => {
    return (value: T) => {
      void setter(value);
      void setPage(1);
    };
  };

  return {
    canRead,
    query,
    /** Trang đang xem (đã sắp + cắt); `undefined` khi chưa có dữ liệu. */
    page: paged,
    columns,
    config,
    q,
    status,
    hasFilters,
    emptyState,
    setPage: (value: number) => void setPage(value),
    setQ: filter((value: string) => setQ(value || null)),
    setStatus: filter((value: string) =>
      setStatus(VEHICLE_TYPE_STATUS_FILTERS.find((known) => known === value) ?? "ALL"),
    ),
    changePageSize: (pageSize: number) => {
      updateConfig((current) => ({ ...current, pageSize }));
      void setPage(1);
    },
    clearFilters: () => {
      void setQ(null);
      void setStatus(null);
      void setPage(1);
    },
  };
}

export type VehicleTypeListState = ReturnType<typeof useVehicleTypeListState>;
