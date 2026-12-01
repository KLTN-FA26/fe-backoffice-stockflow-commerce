/**
 * Shipping — ngân sách chuyến và yêu cầu duyệt vượt ngân sách (QUYET-DINH VC-11, VC-12; HOP-DONG-API §3.4). Mọi lệnh cần
 * `fulfillment-dispatch:UPDATE` và kho trong phạm vi; parse một lần tại biên.
 *
 *   GET  /fulfillment/loads/{id}/freight-budget             → FreightBudgetResponse                        (F3)
 *   POST /fulfillment/loads/{id}/freight-overrun-reviews    {requestId, carrierId, agreedPrice?, pickupAt?,
 *        stopShipmentIds?, note} → 201 FreightOverrunReviewResponse; 409 FREIGHT_OVERRUN_NOT_NEEDED /
 *        FREIGHT_OVERRUN_REVIEW_PENDING / INVALID_LOAD_TRANSITION                                          (F5)
 *   POST /fulfillment/freight-overrun-reviews/{id}/withdrawal {version} → người gửi rút yêu cầu còn chờ     (F8)
 */

import { FREIGHT_API, FREIGHT_LOAD_PATHS, FREIGHT_REVIEW_ACTION_PATHS } from "@/constants/freight";

import { api } from "@/lib/api/client";

import { loadPath } from "./api";
import {
  freightBudgetSchema,
  freightOverrunRequestInputSchema,
  freightOverrunReviewSchema,
} from "./freight-schemas";

import type { FreightBudget, FreightOverrunRequestBody, FreightOverrunReview } from "./types";

export async function getLoadFreightBudget(
  loadId: string,
  signal?: AbortSignal,
): Promise<FreightBudget> {
  const { data } = await api.get<unknown>(`${loadPath(loadId)}/${FREIGHT_LOAD_PATHS.budget}`, {
    signal,
  });
  return freightBudgetSchema.parse(data);
}

export interface RequestFreightOverrunInput {
  loadId: string;
  body: FreightOverrunRequestBody;
}

/** Gửi Quản lý kinh doanh duyệt giá xe vượt ngân sách; thân yêu cầu kiểm `.strict()` trước khi gửi. */
export async function requestFreightOverrun({
  loadId,
  body,
}: RequestFreightOverrunInput): Promise<FreightOverrunReview> {
  const { data } = await api.post<unknown>(
    `${loadPath(loadId)}/${FREIGHT_LOAD_PATHS.reviews}`,
    freightOverrunRequestInputSchema.parse(body),
  );
  return freightOverrunReviewSchema.parse(data);
}

export interface WithdrawFreightOverrunInput {
  reviewId: string;
  version: number;
}

export async function withdrawFreightOverrun({
  reviewId,
  version,
}: WithdrawFreightOverrunInput): Promise<FreightOverrunReview> {
  const { data } = await api.post<unknown>(
    `${FREIGHT_API.overrunReviews}/${encodeURIComponent(reviewId)}/${FREIGHT_REVIEW_ACTION_PATHS.withdraw}`,
    { version },
  );
  return freightOverrunReviewSchema.parse(data);
}
