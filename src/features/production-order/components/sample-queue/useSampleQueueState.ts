import { parseAsString, parseAsStringLiteral, useQueryState } from "nuqs";

import { SAMPLE_QUEUE_ALL, SAMPLE_QUEUE_TABS, STORAGE_KEYS } from "@/constants";

import { usePagedList } from "@/hooks/use-paged-list";

import { useSampleQueue } from "@/features/production-order/sample-hooks";

import type { SampleQueueState, SampleQueueTab } from "@/constants";

const NO_SORT = new Set<string>();

/**
 * State của "Việc mẫu in" trên URL (gửi link thấy đúng ngăn, đúng lọc): `state` (ngăn, mặc định "Tất cả" = không gửi
 * `state` cho BE), `customerId`, trang; số dòng / trang ở localStorage. Số trên tab = `totalElements` của từng ngăn với
 * cùng bộ lọc (một trang 1 dòng mỗi ngăn).
 */
export function useSampleQueueState(canRead: boolean) {
  const paged = usePagedList(STORAGE_KEYS.adminProductionSampleQueueConfig, NO_SORT);
  const [state, setState] = useQueryState(
    "state",
    parseAsStringLiteral(SAMPLE_QUEUE_TABS).withDefault(SAMPLE_QUEUE_ALL),
  );
  const [customerId, setCustomerId] = useQueryState("customerId", parseAsString);
  const filters = { customerId: customerId ?? undefined };
  const query = useSampleQueue(
    {
      state: state === SAMPLE_QUEUE_ALL ? undefined : state,
      ...filters,
      page: paged.apiPage,
      size: paged.pageSize,
    },
    canRead,
  );
  const count = (s?: SampleQueueState) => ({ state: s, ...filters, page: 0, size: 1 });
  const counts = {
    [SAMPLE_QUEUE_ALL]: useSampleQueue(count(), canRead).data?.totalElements,
    NEEDS_MEDIA: useSampleQueue(count("NEEDS_MEDIA"), canRead).data?.totalElements,
    NEEDS_ROUND: useSampleQueue(count("NEEDS_ROUND"), canRead).data?.totalElements,
    AWAITING_CUSTOMER: useSampleQueue(count("AWAITING_CUSTOMER"), canRead).data?.totalElements,
    REPRINT_REQUESTED: useSampleQueue(count("REPRINT_REQUESTED"), canRead).data?.totalElements,
  };
  const hasFilters = customerId !== null;
  return {
    state,
    setState: (next: SampleQueueTab) => {
      void setState(next);
      paged.resetPage();
    },
    customerId,
    setCustomerId: (next: string | null) => {
      void setCustomerId(next || null);
      paged.resetPage();
    },
    hasFilters,
    reset: () => {
      void setCustomerId(null);
      paged.resetPage();
    },
    query,
    counts,
    paged,
  };
}

export type SampleQueueListState = ReturnType<typeof useSampleQueueState>;
