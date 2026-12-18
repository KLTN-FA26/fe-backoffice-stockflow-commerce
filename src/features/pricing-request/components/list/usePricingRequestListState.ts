import {
  parseAsBoolean,
  parseAsInteger,
  parseAsString,
  parseAsStringLiteral,
  useQueryState,
} from "nuqs";

import { PAGE_SIZE } from "@/constants";
import { PRICING_REQUEST_STATUSES, PRICING_REQUEST_STEPS } from "@/constants/quote-costing";
import { STORAGE_KEYS } from "@/constants/storage-keys";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { usePageConfig } from "@/hooks/use-page-config";

import { LIST_PAGE_SIZE_OPTIONS } from "@/components/backoffice/ServerTableBody";

import { usePricingRequests } from "../../queries";

export type PricingListMode = "sales" | "routing";

interface PageConfig {
  pageSize: number;
}
const DEFAULT_CONFIG: PageConfig = { pageSize: PAGE_SIZE.md };
const mergeConfig = (stored: Partial<PageConfig>, fallback: PageConfig): PageConfig => ({
  pageSize:
    stored.pageSize && LIST_PAGE_SIZE_OPTIONS.includes(stored.pageSize)
      ? stored.pageSize
      : fallback.pageSize,
});

/**
 * State of the pricing-request list (BE `GET /pricing-requests`, HOP-DONG-API §2.1): page and filters on the URL
 * (`status`, `step`, `overdue`, `responsibleToMe`, `q`), rows per page in localStorage. The coordinator's queue opens on
 * `step=ROUTING` while no status is chosen.
 */
export function usePricingRequestListState(canRead: boolean, mode: PricingListMode) {
  const [page, setPage] = useQueryState("page", parseAsInteger.withDefault(1));
  const [q, setQ] = useQueryState("q", parseAsString.withDefault(""));
  const [status, setStatus] = useQueryState(
    "status",
    parseAsStringLiteral(PRICING_REQUEST_STATUSES),
  );
  const [rawStep, setStep] = useQueryState("step", parseAsStringLiteral(PRICING_REQUEST_STEPS));
  const [overdue, setOverdue] = useQueryState("overdue", parseAsBoolean);
  const [mine, setMine] = useQueryState("responsibleToMe", parseAsBoolean);
  const step = rawStep ?? (mode === "routing" && !status ? "ROUTING" : null);
  const debouncedQ = useDebouncedValue(q, 300);
  const { config, updateConfig } = usePageConfig(
    STORAGE_KEYS.adminPricingRequestsConfig,
    DEFAULT_CONFIG,
    mergeConfig,
  );
  const query = usePricingRequests(
    {
      page: Math.max(0, page - 1),
      size: config.pageSize,
      q: debouncedQ.trim() || undefined,
      status,
      step,
      overdue,
      responsibleToMe: mine ?? undefined,
    },
    { enabled: canRead },
  );
  const reset =
    <T>(setter: (value: T) => unknown) =>
    (value: T) => {
      void setter(value);
      void setPage(1);
    };

  return {
    query,
    pageSize: config.pageSize,
    q,
    status,
    step,
    overdue,
    mine,
    hasFilters:
      q.trim() !== "" || status !== null || rawStep !== null || overdue !== null || mine !== null,
    setPage: (zeroBased: number) => void setPage(zeroBased + 1),
    setQ: reset((value: string) => setQ(value || null)),
    setStatus: reset(setStatus),
    setStep: reset(setStep),
    setOverdue: reset(setOverdue),
    setMine: reset(setMine),
    changePageSize: (pageSize: number) => {
      updateConfig((current) => ({ ...current, pageSize }));
      void setPage(1);
    },
    clearFilters: () => {
      void setQ(null);
      void setStatus(null);
      void setStep(null);
      void setOverdue(null);
      void setMine(null);
      void setPage(1);
    },
  };
}

export type PricingRequestListState = ReturnType<typeof usePricingRequestListState>;
