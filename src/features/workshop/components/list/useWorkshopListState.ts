import { parseAsInteger, parseAsString, parseAsStringLiteral, useQueryState } from "nuqs";

import { PAGE_SIZE, STORAGE_KEYS, WORKSHOP_COLUMNS, WORKSHOP_STATUSES } from "@/constants";
import { usePageConfig } from "@/hooks/use-page-config";
import { useAssignedWarehouses } from "@/lib/auth";

import { useWorkshopPage, useWorkshopProgress } from "@/features/workshop/queries";
import { figuresLookup } from "@/features/workshop/selectors";

import { LIST_PAGE_SIZE_OPTIONS } from "@/components/backoffice/ServerTableBody";

import type { SortDirection } from "@/features/workshop/selectors";

/** `?sort=` — cột duy nhất sắp xếp được. */
const SORT = {
  asc: `${WORKSHOP_COLUMNS.REMAINING},asc`,
  desc: `${WORKSHOP_COLUMNS.REMAINING},desc`,
} as const satisfies Record<SortDirection, string>;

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

/** State danh sách xưởng — trang, tìm, kho, trạng thái, sắp xếp trên URL; số dòng / trang ở localStorage. Lọc tại chỗ. */
export function useWorkshopListState(canRead: boolean) {
  const [page, setPage] = useQueryState("page", parseAsInteger.withDefault(1));
  const [q, setQ] = useQueryState("q", parseAsString.withDefault(""));
  const [warehouseId, setWarehouseId] = useQueryState("warehouse", parseAsString);
  const [status, setStatus] = useQueryState("status", parseAsStringLiteral(WORKSHOP_STATUSES));
  const [sort, setSort] = useQueryState("sort", parseAsStringLiteral([SORT.asc, SORT.desc]));
  const remainingSort: SortDirection | null = sort && (sort === SORT.asc ? "asc" : "desc");
  const { config, updateConfig } = usePageConfig(
    STORAGE_KEYS.adminWorkshopsConfig,
    DEFAULT_CONFIG,
    mergeConfig,
  );
  const progress = useWorkshopProgress(canRead);
  // Lần tải lại bị lỗi: không giữ số cũ như thể còn đúng
  const figuresOf = figuresLookup(
    progress.isError ? undefined : progress.data,
    useAssignedWarehouses(),
  );
  const query = useWorkshopPage(
    { page: Math.max(0, page - 1), size: config.pageSize, q, warehouseId, status, remainingSort },
    figuresOf,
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
    progress,
    remainingSort,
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
    setRemainingSort: withPageReset((direction: SortDirection | null) =>
      setSort(direction && SORT[direction]),
    ),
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
