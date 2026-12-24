import { parseAsInteger, parseAsString, parseAsStringLiteral, useQueryState } from "nuqs";

import { PAGE_SIZE, STORAGE_KEYS, WORKSHOP_STATUSES } from "@/constants";
import { usePageConfig } from "@/hooks/use-page-config";

import { useWorkshopPage } from "@/features/workshop/queries";

import { LIST_PAGE_SIZE_OPTIONS } from "@/components/backoffice/ServerTableBody";

interface WorkshopPageConfig {
  pageSize: number;
}

const DEFAULT_CONFIG: WorkshopPageConfig = { pageSize: PAGE_SIZE.md };

const mergeConfig = (
  stored: Partial<WorkshopPageConfig>,
  fallback: WorkshopPageConfig,
): WorkshopPageConfig => ({
  pageSize:
    stored.pageSize && LIST_PAGE_SIZE_OPTIONS.includes(stored.pageSize)
      ? stored.pageSize
      : fallback.pageSize,
});

/** State danh sách xưởng — trang, tìm, kho, trạng thái trên URL; số dòng / trang ở localStorage. Lọc tại chỗ. */
export function useWorkshopListState(canRead: boolean) {
  const [page, setPage] = useQueryState("page", parseAsInteger.withDefault(1));
  const [q, setQ] = useQueryState("q", parseAsString.withDefault(""));
  const [warehouseId, setWarehouseId] = useQueryState("warehouse", parseAsString);
  const [status, setStatus] = useQueryState("status", parseAsStringLiteral(WORKSHOP_STATUSES));
  const { config, updateConfig } = usePageConfig(
    STORAGE_KEYS.adminWorkshopsConfig,
    DEFAULT_CONFIG,
    mergeConfig,
  );
  const query = useWorkshopPage(
    { page: Math.max(0, page - 1), size: config.pageSize, q, warehouseId, status },
    canRead,
  );

  const withPageReset =
    <T>(setter: (value: T) => unknown) =>
    (value: T) => {
      void setter(value);
      void setPage(1);
    };

  return {
    query,
    warehouses: query.data?.warehouses ?? [],
    pageSize: config.pageSize,
    q,
    warehouseId,
    status,
    hasFilters: q.trim() !== "" || warehouseId !== null || status !== null,
    setPage: (zeroBased: number) => void setPage(zeroBased + 1),
    setQ: withPageReset((value: string) => setQ(value || null)),
    setWarehouseId: withPageReset(setWarehouseId),
    setStatus: withPageReset(setStatus),
    changePageSize: (pageSize: number) => {
      updateConfig((current) => ({ ...current, pageSize }));
      void setPage(1);
    },
    clearFilters: () => {
      void setQ(null);
      void setWarehouseId(null);
      void setStatus(null);
      void setPage(1);
    },
  };
}

export type WorkshopListState = ReturnType<typeof useWorkshopListState>;
