/**
 * Query + mutation vòng mẫu in. Mở vòng 1 đổi trạng thái Đơn sản xuất (Accepted → Sample Pending) → làm mới cả đơn,
 * lịch sản xuất và cờ trễ; thêm tệp / ngày gửi mẫu vật chỉ đổi danh sách vòng.
 */

import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { PRODUCTION_TOAST_MESSAGES as T, SHARED_QUERY_ROOTS } from "@/constants";
import { QUERY_TIMES } from "@/lib/api/query-client";
import { createMutation } from "@/lib/api/query-factory";
import { withStaleRefetch } from "@/lib/api/stale-refetch";

import { isStaleProductionOrderError } from "./errors";
import { productionOrderKeys } from "./queries";
import {
  addSampleMedia,
  getSampleRounds,
  listSampleQueue,
  openSampleRound,
  recordPhysicalSample,
} from "./sample-api";

import type { SampleQueueParams } from "./sample-api";

const roundsKey = (orderId: string) =>
  [...productionOrderKeys.detail(orderId), "sample-rounds"] as const;
export const sampleRoundKeys = {
  of: roundsKey,
  /** Link xem một tệp mẫu — chỉ nằm trong cache truy vấn, không lưu. */
  mediaLink: (orderId: string, roundId: string, mediaId: string) =>
    [...roundsKey(orderId), roundId, "media", mediaId] as const,
  /** Hàng chờ việc mẫu in — dưới root `production-orders`: mở vòng / thêm tệp làm mới luôn. */
  queue: (params: SampleQueueParams) =>
    [...productionOrderKeys.all, "sample-queue", params] as const,
};

export function useSampleRounds(orderId: string, enabled: boolean) {
  return useQuery({
    queryKey: sampleRoundKeys.of(orderId),
    queryFn: ({ signal }) => getSampleRounds(orderId, signal),
    enabled,
    ...QUERY_TIMES.detail,
  });
}

/** "Việc mẫu in" (D137), một ngăn một trang. */
export function useSampleQueue(params: SampleQueueParams, enabled: boolean) {
  return useQuery({
    queryKey: sampleRoundKeys.queue(params),
    queryFn: ({ signal }) => listSampleQueue(params, signal),
    enabled,
    placeholderData: keepPreviousData,
    ...QUERY_TIMES.list,
  });
}

export const useOpenSampleRound = createMutation(openSampleRound, {
  invalidate: [
    productionOrderKeys.all,
    [SHARED_QUERY_ROOTS.productionSchedule],
    [SHARED_QUERY_ROOTS.delayAlerts],
  ],
  successMessage: T.roundOpened,
  showErrorToast: false,
});

// A SKU gone from the round (SAMPLE_ROUND_LINE_NOT_FOUND) or a stale order reloads the rounds, so the next try is right.
export const useAddSampleMedia = withStaleRefetch(
  createMutation(addSampleMedia, {
    invalidate: [productionOrderKeys.all],
    successMessage: T.mediaAdded,
    showErrorToast: false,
  }),
  [productionOrderKeys.all],
  isStaleProductionOrderError,
);

export const useRecordPhysicalSample = createMutation(recordPhysicalSample, {
  invalidate: [productionOrderKeys.all],
  successMessage: T.physicalRecorded,
  showErrorToast: false,
});
