import { parseAsInteger, parseAsString, parseAsStringLiteral, useQueryState } from "nuqs";

import { DRIVER_LICENSE_CLASSES, STORAGE_KEYS } from "@/constants";
import { useColumnVisibility } from "@/hooks/use-column-visibility";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { usePageConfig } from "@/hooks/use-page-config";

import { useDrivers } from "@/features/driver/queries";

import {
  DEFAULT_CONFIG,
  DEFAULT_DRIVER_COLUMNS,
  DRIVER_COLUMN_KEYS,
  DRIVER_STATUS_FILTERS,
  LOCKED_DRIVER_COLUMNS,
  mergeStoredConfig,
} from "./constants";

export type DriverListEmptyState = "none" | "no-data" | "no-results" | "invalid-page";

/**
 * State danh sách tài xế — trang, tìm, trạng thái, kho, hạng bằng và hồ sơ đang mở nhật ký (`driverId`, từ link thông
 * báo chuyển kho) trên URL; số dòng / trang, cột ở localStorage. Phân trang, tìm và lọc do BE.
 */
export function useDriverListState(canRead: boolean) {
  const [page, setPage] = useQueryState("page", parseAsInteger.withDefault(1));
  const [q, setQ] = useQueryState("q", parseAsString.withDefault(""));
  const [status, setStatus] = useQueryState(
    "status",
    parseAsStringLiteral(DRIVER_STATUS_FILTERS).withDefault("ALL"),
  );
  const [warehouseId, setWarehouseId] = useQueryState("warehouseId", parseAsString);
  const [licenseClass, setLicenseClass] = useQueryState(
    "licenseClass",
    parseAsStringLiteral(DRIVER_LICENSE_CLASSES),
  );
  const [openDriverId, setOpenDriverId] = useQueryState("driverId", parseAsString);
  const debouncedQ = useDebouncedValue(q, 300);
  const { config, updateConfig } = usePageConfig(
    STORAGE_KEYS.adminDriversConfig,
    DEFAULT_CONFIG,
    mergeStoredConfig,
  );
  const columns = useColumnVisibility(STORAGE_KEYS.adminDriversColumns, DRIVER_COLUMN_KEYS, {
    defaults: DEFAULT_DRIVER_COLUMNS,
    locked: LOCKED_DRIVER_COLUMNS,
  });
  const query = useDrivers(
    {
      page: Math.max(0, page - 1),
      size: config.pageSize,
      search: debouncedQ,
      status: status === "ALL" ? undefined : status,
      warehouseId: warehouseId ?? undefined,
      licenseClass: licenseClass ?? undefined,
    },
    { enabled: canRead },
  );
  const paged = query.data;
  const filtered = (text: string) =>
    text.trim() !== "" || status !== "ALL" || Boolean(warehouseId) || Boolean(licenseClass);
  let emptyState: DriverListEmptyState = "none";
  if (paged && paged.totalElements === 0)
    emptyState = filtered(debouncedQ) ? "no-results" : "no-data";
  else if (paged && paged.items.length === 0) emptyState = "invalid-page";

  const filter =
    <T>(setter: (value: T) => unknown) =>
    (value: T) => {
      void setter(value);
      void setPage(1);
    };

  return {
    canRead,
    query,
    page: paged,
    columns,
    config,
    q,
    status,
    warehouseId,
    licenseClass,
    openDriverId,
    hasFilters: filtered(q),
    emptyState,
    setPage: (value: number) => void setPage(value),
    setQ: filter((value: string) => setQ(value || null)),
    setStatus: filter((value: string) =>
      setStatus(DRIVER_STATUS_FILTERS.find((known) => known === value) ?? "ALL"),
    ),
    setWarehouseId: filter((value: string | null) => setWarehouseId(value)),
    setLicenseClass: filter((value: string | null) =>
      setLicenseClass(DRIVER_LICENSE_CLASSES.find((known) => known === value) ?? null),
    ),
    setOpenDriverId: (value: string | null) => void setOpenDriverId(value),
    changePageSize: (pageSize: number) => {
      updateConfig((current) => ({ ...current, pageSize }));
      void setPage(1);
    },
    clearFilters: () => {
      void setQ(null);
      void setStatus(null);
      void setWarehouseId(null);
      void setLicenseClass(null);
      void setPage(1);
    },
  };
}

export type DriverListState = ReturnType<typeof useDriverListState>;
