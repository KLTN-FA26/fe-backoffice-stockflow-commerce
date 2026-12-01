"use client";

import { STORAGE_KEYS, WAREHOUSE_PERMISSIONS } from "@/constants";

import { useAssignedWarehouses } from "@/lib/auth/assigned-warehouses";
import { useCan } from "@/lib/auth/components/Can";
import { useWarehouseOptions } from "@/lib/references/warehouse-options";
import { usePageConfig } from "@/hooks/use-page-config";

import { resolveWarehouseId } from "../selectors";

export interface FloorWarehouseOption {
  id: string;
  label: string;
}

const DEFAULT_CONFIG: { warehouseId: string | null } = { warehouseId: null };

/**
 * Kho để xem tổng quan: người bị giới hạn theo kho → các kho được gán (`/identity/me/permissions`); người không bị giới
 * hạn → danh mục kho đang hoạt động. Nhiều kho → nhớ lựa chọn theo trình duyệt (`usePageConfig`), không dùng kho toàn
 * app. UI-only: BE trả 403 OUT_OF_DATA_SCOPE khi kho không được gán.
 */
export function useFloorWarehouse() {
  const assigned = useAssignedWarehouses();
  const canListWarehouses = useCan(WAREHOUSE_PERMISSIONS.read);
  const directory = useWarehouseOptions(assigned.scope === "all" && canListWarehouses);
  const { config, setConfig } = usePageConfig(
    STORAGE_KEYS.adminWarehouseFloorConfig,
    DEFAULT_CONFIG,
    (stored, fallback) => ({ ...fallback, ...stored }),
  );

  const options: FloorWarehouseOption[] =
    assigned.scope === "restricted"
      ? assigned.warehouses.map((w) => ({ id: w.id, label: w.prefix }))
      : (directory.data ?? [])
          .filter((w) => w.active)
          .map((w) => ({ id: w.warehouseId, label: `${w.code} · ${w.name}` }));

  return {
    options,
    warehouseId: resolveWarehouseId(options, config.warehouseId),
    setWarehouseId: (warehouseId: string) => setConfig({ warehouseId }),
    isLoading: assigned.isLoading || directory.isLoading,
  };
}
