import { parseAsInteger, parseAsString, parseAsStringLiteral, useQueryState } from "nuqs";

import { STORAGE_KEYS } from "@/constants";
import { useColumnVisibility } from "@/hooks/use-column-visibility";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { usePageConfig } from "@/hooks/use-page-config";

import { useVehicles } from "@/features/vehicle/queries";

import {
  DEFAULT_CONFIG,
  DEFAULT_VEHICLE_COLUMNS,
  LOCKED_VEHICLE_COLUMNS,
  mergeStoredConfig,
  VEHICLE_COLUMN_KEYS,
  VEHICLE_STATUS_FILTERS,
} from "./constants";

export type VehicleListEmptyState = "none" | "no-data" | "no-results" | "invalid-page";

/**
 * State danh sách xe — trang, tìm, trạng thái, kho, loại xe và xe đang mở nhật ký (`vehicleId`, từ link thông báo) trên
 * URL; số dòng / trang, cột, khối số xe theo kho ở localStorage. Phân trang, tìm và lọc do BE.
 */
export function useVehicleListState(canRead: boolean) {
  const [page, setPage] = useQueryState("page", parseAsInteger.withDefault(1));
  const [q, setQ] = useQueryState("q", parseAsString.withDefault(""));
  const [status, setStatus] = useQueryState(
    "status",
    parseAsStringLiteral(VEHICLE_STATUS_FILTERS).withDefault("ALL"),
  );
  const [warehouseId, setWarehouseId] = useQueryState("warehouseId", parseAsString);
  const [vehicleTypeId, setVehicleTypeId] = useQueryState("vehicleTypeId", parseAsString);
  const [openVehicleId, setOpenVehicleId] = useQueryState("vehicleId", parseAsString);
  const debouncedQ = useDebouncedValue(q, 300);
  const { config, updateConfig } = usePageConfig(
    STORAGE_KEYS.adminVehiclesConfig,
    DEFAULT_CONFIG,
    mergeStoredConfig,
  );
  const columns = useColumnVisibility(STORAGE_KEYS.adminVehiclesColumns, VEHICLE_COLUMN_KEYS, {
    defaults: DEFAULT_VEHICLE_COLUMNS,
    locked: LOCKED_VEHICLE_COLUMNS,
  });
  const query = useVehicles(
    {
      page: Math.max(0, page - 1),
      size: config.pageSize,
      search: debouncedQ,
      status: status === "ALL" ? undefined : status,
      warehouseId: warehouseId ?? undefined,
      vehicleTypeId: vehicleTypeId ?? undefined,
    },
    { enabled: canRead },
  );
  const paged = query.data;
  const filtered = (text: string) =>
    text.trim() !== "" || status !== "ALL" || Boolean(warehouseId) || Boolean(vehicleTypeId);
  let emptyState: VehicleListEmptyState = "none";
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
    vehicleTypeId,
    openVehicleId,
    hasFilters: filtered(q),
    emptyState,
    setPage: (value: number) => void setPage(value),
    setQ: filter((value: string) => setQ(value || null)),
    setStatus: filter((value: string) =>
      setStatus(VEHICLE_STATUS_FILTERS.find((known) => known === value) ?? "ALL"),
    ),
    setWarehouseId: filter((value: string | null) => setWarehouseId(value)),
    setVehicleTypeId: filter((value: string | null) => setVehicleTypeId(value)),
    setOpenVehicleId: (value: string | null) => void setOpenVehicleId(value),
    toggleFleet: () => updateConfig((current) => ({ ...current, showFleet: !current.showFleet })),
    changePageSize: (pageSize: number) => {
      updateConfig((current) => ({ ...current, pageSize }));
      void setPage(1);
    },
    clearFilters: () => {
      void setQ(null);
      void setStatus(null);
      void setWarehouseId(null);
      void setVehicleTypeId(null);
      void setPage(1);
    },
  };
}

export type VehicleListState = ReturnType<typeof useVehicleListState>;
