/** Duyệt giá xe vượt ngân sách — query hooks. Root `freight-overruns` dùng chung với ngân sách chuyến ở hộp đặt xe. */

import { SHARED_QUERY_ROOTS } from "@/constants";

import { createDetailQuery, createListQuery, createQueryKeys } from "@/lib/api/query-factory";

import { getFreightOverrunReview, listFreightOverrunReviews } from "./api";

import type { ListFreightOverrunParams } from "./api";
import type { FreightOverrunReview } from "./types";

export const freightOverrunKeys = createQueryKeys<ListFreightOverrunParams>(
  SHARED_QUERY_ROOTS.freightOverruns,
);

export const useFreightOverrunReviews = createListQuery<
  FreightOverrunReview,
  ListFreightOverrunParams
>(freightOverrunKeys, listFreightOverrunReviews);

export const useFreightOverrunReview = createDetailQuery<FreightOverrunReview>(
  freightOverrunKeys,
  getFreightOverrunReview,
);
