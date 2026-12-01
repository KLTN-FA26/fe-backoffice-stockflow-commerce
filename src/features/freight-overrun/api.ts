/**
 * Duyệt giá xe vượt ngân sách — API back office (BE `FreightOverrunReviewController`, HOP-DONG-API §3.4). Parse tại biên.
 *
 *   GET  /fulfillment/freight-overrun-reviews?status=&warehouseId=&page=&size=   (fulfillment-freight-overruns:READ)  F9
 *        REQUESTED cũ nhất trước, trạng thái khác mới nhất trước; BE lọc theo phạm vi kho
 *   GET  /fulfillment/freight-overrun-reviews/{id}                              (…:READ)                            F10
 *   POST /fulfillment/freight-overrun-reviews/{id}/approval  {version, note?}  (…:APPROVE)                          F6
 *   POST /fulfillment/freight-overrun-reviews/{id}/rejection {version, reason} (…:APPROVE)                          F7
 *   Lỗi: 404 FREIGHT_OVERRUN_REVIEW_NOT_FOUND, 409 OPTIMISTIC_LOCK / FREIGHT_OVERRUN_REVIEW_NOT_PENDING,
 *   403 FREIGHT_OVERRUN_REVIEW_SELF (người duyệt là người gửi).
 */

import { PAGE_SIZE } from "@/constants";
import { FREIGHT_API, FREIGHT_REVIEW_ACTION_PATHS } from "@/constants/freight";

import { api } from "@/lib/api/client";

import {
  freightOverrunApproveInputSchema,
  freightOverrunRejectInputSchema,
  freightOverrunReviewPageSchema,
  freightOverrunReviewSchema,
} from "./schemas";

import type { FreightOverrunReviewStatus } from "@/constants/statuses";
import type { ListQueryParams, PaginatedResponse } from "@/lib/api/query-factory";
import type {
  FreightOverrunApproveBody,
  FreightOverrunRejectBody,
  FreightOverrunReview,
} from "./types";

const reviewPath = (id: string, action?: string) =>
  `${FREIGHT_API.overrunReviews}/${encodeURIComponent(id)}${action ? `/${action}` : ""}`;

export interface ListFreightOverrunParams extends ListQueryParams {
  page?: number;
  size?: number;
  /** BE nhận MỘT trạng thái; vắng = mọi trạng thái. */
  status?: FreightOverrunReviewStatus;
}

export async function listFreightOverrunReviews(
  params: ListFreightOverrunParams,
  signal?: AbortSignal,
): Promise<PaginatedResponse<FreightOverrunReview>> {
  const { page = 0, size = PAGE_SIZE.md, status } = params;
  const query = new URLSearchParams({ page: String(Math.max(0, page)), size: String(size) });
  if (status) query.set("status", status);
  const { data } = await api.get<unknown>(FREIGHT_API.overrunReviews, { params: query, signal });
  return freightOverrunReviewPageSchema.parse(data);
}

export async function getFreightOverrunReview(
  id: string,
  signal?: AbortSignal,
): Promise<FreightOverrunReview> {
  const { data } = await api.get<unknown>(reviewPath(id), { signal });
  return freightOverrunReviewSchema.parse(data);
}

export async function approveFreightOverrun(input: {
  id: string;
  body: FreightOverrunApproveBody;
}): Promise<FreightOverrunReview> {
  const { data } = await api.post<unknown>(
    reviewPath(input.id, FREIGHT_REVIEW_ACTION_PATHS.approve),
    freightOverrunApproveInputSchema.parse(input.body),
  );
  return freightOverrunReviewSchema.parse(data);
}

export async function rejectFreightOverrun(input: {
  id: string;
  body: FreightOverrunRejectBody;
}): Promise<FreightOverrunReview> {
  const { data } = await api.post<unknown>(
    reviewPath(input.id, FREIGHT_REVIEW_ACTION_PATHS.reject),
    freightOverrunRejectInputSchema.parse(input.body),
  );
  return freightOverrunReviewSchema.parse(data);
}
