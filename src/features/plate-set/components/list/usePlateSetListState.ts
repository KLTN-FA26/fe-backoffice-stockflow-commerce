import { parseAsInteger, parseAsString, parseAsStringLiteral, useQueryState } from "nuqs";

import { PAGE_SIZE } from "@/constants";
import { PLATE_SET_FILTER_STATUSES } from "@/constants/plate-set";
import { STORAGE_KEYS } from "@/constants/storage-keys";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { usePageConfig } from "@/hooks/use-page-config";

import { LIST_PAGE_SIZE_OPTIONS } from "@/components/backoffice/ServerTableBody";

import { usePlateSets } from "../../queries";

interface PlateSetPageConfig {
  pageSize: number;
}

const DEFAULT_CONFIG: PlateSetPageConfig = { pageSize: PAGE_SIZE.md };
const SEARCH_DEBOUNCE_MS = 300;

const mergeConfig = (
  stored: Partial<PlateSetPageConfig>,
  fallback: PlateSetPageConfig,
): PlateSetPageConfig => ({
  pageSize:
    stored.pageSize && LIST_PAGE_SIZE_OPTIONS.includes(stored.pageSize)
      ? stored.pageSize
      : fallback.pageSize,
});

/**
 * State danh sách bộ khuôn — trang và bộ lọc trên URL (BE `GET /plate-sets`: `sku` chứa chuỗi, `status` một giá trị,
 * `holderWorkshopId`, `customerId`, `expiringWithinDays`); số dòng / trang ở localStorage.
 */
export function usePlateSetListState(canRead: boolean) {
  const [page, setPage] = useQueryState("page", parseAsInteger.withDefault(1));
  const [sku, setSku] = useQueryState("sku", parseAsString.withDefault(""));
  const [status, setStatus] = useQueryState(
    "status",
    parseAsStringLiteral(PLATE_SET_FILTER_STATUSES),
  );
  const [holderId, setHolderId] = useQueryState("holder", parseAsString.withDefault(""));
  const [customerId, setCustomerId] = useQueryState("customer", parseAsString.withDefault(""));
  const [expiring, setExpiring] = useQueryState("expiring", parseAsInteger);
  const debouncedSku = useDebouncedValue(sku, SEARCH_DEBOUNCE_MS);
  const { config, updateConfig } = usePageConfig(
    STORAGE_KEYS.adminPlateSetsConfig,
    DEFAULT_CONFIG,
    mergeConfig,
  );
  const query = usePlateSets(
    {
      page: Math.max(0, page - 1),
      size: config.pageSize,
      sku: debouncedSku,
      status: status ?? undefined,
      holderWorkshopId: holderId || undefined,
      customerId: customerId || undefined,
      expiringWithinDays: expiring != null && expiring >= 0 ? expiring : undefined,
    },
    { enabled: canRead },
  );

  const withPageReset =
    <T>(setter: (value: T) => unknown) =>
    (value: T) => {
      void setter(value);
      void setPage(1);
    };

  return {
    canRead,
    query,
    pageSize: config.pageSize,
    sku,
    status,
    holderId,
    customerId,
    expiring,
    hasFilters:
      sku.trim() !== "" ||
      status !== null ||
      holderId !== "" ||
      customerId !== "" ||
      expiring !== null,
    setPage: (zeroBased: number) => void setPage(zeroBased + 1),
    setSku: withPageReset((value: string) => setSku(value || null)),
    setStatus: withPageReset(setStatus),
    setHolderId: withPageReset((value: string) => setHolderId(value || null)),
    setCustomerId: withPageReset((value: string) => setCustomerId(value || null)),
    setExpiring: withPageReset(setExpiring),
    changePageSize: (pageSize: number) => {
      updateConfig((current) => ({ ...current, pageSize }));
      void setPage(1);
    },
    clearFilters: () => {
      void setSku(null);
      void setStatus(null);
      void setHolderId(null);
      void setCustomerId(null);
      void setExpiring(null);
      void setPage(1);
    },
  };
}

export type PlateSetListState = ReturnType<typeof usePlateSetListState>;
