import { parseAsString, parseAsStringLiteral, useQueryState } from "nuqs";

import { SAMPLE_QUEUE_STATES, STORAGE_KEYS } from "@/constants";

import { usePagedList } from "@/hooks/use-paged-list";

import { useSampleQueue } from "@/features/production-order/sample-hooks";

import type { SampleQueueState } from "@/constants";

const NO_SORT = new Set<string>();

/**
 * State của "Việc mẫu in" trên URL (gửi link thấy đúng ngăn, đúng lọc): `state` (ngăn, mặc định Cần mở vòng),
 * `producerId`, `customerId`, trang; số dòng / trang ở localStorage. Không có `production-dispatch:READ` thì
 * `producerId` trên URL bị bỏ qua (BE trả 403 OUT_OF_DATA_SCOPE). Số trên tab = `totalElements` của từng ngăn với cùng
 * bộ lọc (một trang 1 dòng mỗi ngăn).
 */
export function useSampleQueueState(canRead: boolean, canFilterProducer: boolean) {
  const paged = usePagedList(STORAGE_KEYS.adminProductionSampleQueueConfig, NO_SORT);
  const [state, setState] = useQueryState(
    "state",
    parseAsStringLiteral(SAMPLE_QUEUE_STATES).withDefault("NEEDS_ROUND"),
  );
  const [urlProducerId, setProducerId] = useQueryState("producerId", parseAsString);
  const [customerId, setCustomerId] = useQueryState("customerId", parseAsString);
  const producerId = canFilterProducer ? urlProducerId : null;
  const filters = { producerId: producerId ?? undefined, customerId: customerId ?? undefined };
  const query = useSampleQueue(
    { state, ...filters, page: paged.apiPage, size: paged.pageSize },
    canRead,
  );
  const count = (s: SampleQueueState) => ({ state: s, ...filters, page: 0, size: 1 });
  const counts = {
    NEEDS_MEDIA: useSampleQueue(count("NEEDS_MEDIA"), canRead).data?.totalElements,
    NEEDS_ROUND: useSampleQueue(count("NEEDS_ROUND"), canRead).data?.totalElements,
    AWAITING_CUSTOMER: useSampleQueue(count("AWAITING_CUSTOMER"), canRead).data?.totalElements,
    REPRINT_REQUESTED: useSampleQueue(count("REPRINT_REQUESTED"), canRead).data?.totalElements,
  };
  const hasFilters = producerId !== null || customerId !== null;
  return {
    state,
    setState: (next: SampleQueueState) => {
      void setState(next);
      paged.resetPage();
    },
    producerId,
    setProducerId: (next: string | null) => {
      void setProducerId(next);
      paged.resetPage();
    },
    customerId,
    setCustomerId: (next: string | null) => {
      void setCustomerId(next || null);
      paged.resetPage();
    },
    hasFilters,
    reset: () => {
      void setProducerId(null);
      void setCustomerId(null);
      paged.resetPage();
    },
    query,
    counts,
    paged,
  };
}

export type SampleQueueListState = ReturnType<typeof useSampleQueueState>;
