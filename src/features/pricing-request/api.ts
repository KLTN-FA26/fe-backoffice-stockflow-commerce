/**
 * Yêu cầu xin giá — API (HOP-DONG-API 18/12 §2, §3, §6.1). Parse một lần ở đây. Đổi phương án ở `route-change-api.ts`.
 */

import { PAGE_SIZE } from "@/constants";
import { api } from "@/lib/api/client";

import { pricingRequestDraftSchema } from "./draft-schemas";
import { routingViewSchema } from "./routing-schemas";
import {
  drawnQuoteSchema,
  pricingRequestCountsSchema,
  pricingRequestPageSchema,
  pricingRequestSchema,
} from "./schemas";

import type { PricingRequestCreateSource } from "@/constants/routes";
import type { ListQueryParams, PaginatedResponse } from "@/lib/api/query-factory";
import type {
  DrawnQuote,
  PricingRequest,
  PricingRequestCounts,
  PricingRequestDraft,
  PricingRequestRow,
  PricingRequestSource,
  PricingRequestStatus,
  PricingRequestStep,
  RoutingView,
} from "./types";

const BASE = "/pricing-requests";
export const pricingRequestPath = (id: string, suffix = "") =>
  `${BASE}/${encodeURIComponent(id)}${suffix}`;

export interface ListPricingRequestParams extends ListQueryParams {
  page?: number;
  size?: number;
  sort?: string;
  status?: PricingRequestStatus | null;
  step?: PricingRequestStep | null;
  overdue?: boolean | null;
  customerId?: string | null;
  responsibleToMe?: boolean;
  q?: string;
}

export async function listPricingRequests(
  params: ListPricingRequestParams,
  signal?: AbortSignal,
): Promise<PaginatedResponse<PricingRequestRow>> {
  const { page = 0, size = PAGE_SIZE.md, sort, status, step, overdue, customerId, q } = params;
  const query = new URLSearchParams({ page: String(Math.max(0, page)), size: String(size) });
  if (sort) query.set("sort", sort);
  if (status) query.set("status", status);
  if (step) query.set("step", step);
  if (overdue !== null && overdue !== undefined) query.set("overdue", String(overdue));
  if (customerId) query.set("customerId", customerId);
  if (params.responsibleToMe) query.set("responsibleToMe", "true");
  if (q?.trim()) query.set("q", q.trim());
  const { data } = await api.get<unknown>(BASE, { params: query, signal });
  return pricingRequestPageSchema.parse(data);
}

export async function getPricingRequest(id: string, signal?: AbortSignal): Promise<PricingRequest> {
  const { data } = await api.get<unknown>(pricingRequestPath(id), { signal });
  return pricingRequestSchema.parse(data);
}

export async function getPricingRequestCounts(
  responsibleToMe: boolean,
  signal?: AbortSignal,
): Promise<PricingRequestCounts> {
  const params = responsibleToMe ? { responsibleToMe: true } : {};
  const { data } = await api.get<unknown>(`${BASE}/status-counts`, { params, signal });
  return pricingRequestCountsSchema.parse(data);
}

/** §2.4: writes nothing; exactly one source key (the screen's URL carries it). */
export async function getPricingRequestPrefill(
  source: PricingRequestCreateSource,
  signal?: AbortSignal,
): Promise<PricingRequestDraft> {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(source)) {
    if (typeof value === "string" && value) query.set(key, value);
  }
  for (const sku of source.skus ?? []) query.append("skus", sku);
  const { data } = await api.get<unknown>(`${BASE}/prefill`, { params: query, signal });
  return pricingRequestDraftSchema.parse(data);
}

export interface PricingRequestLineBody {
  sku: string;
  designId: string | null;
  cartons: number;
  batchCartons: number[];
  amendsOrderLineId: string | null;
}

export interface PricingRequestBody {
  batchCount: number;
  requestedDeliveryDate: string | null;
  deliveryDates: string[];
  deliveryAddressId: string;
  salesNote: string | null;
  /** HOP-DONG-API-L6 §F(1): lý do có dòng dưới MOQ (tối đa 500); null khi không có. */
  belowMoqNote: string | null;
  lines: PricingRequestLineBody[];
}

export interface CreatePricingRequestBody extends PricingRequestBody {
  requestId: string;
  source: PricingRequestSource;
  customerId: string;
  sourceQuoteRequestId: string | null;
  requotedFromQuoteId: string | null;
  requotedFromOrderId: string | null;
  amendsOrderId: string | null;
}

export async function createPricingRequest(
  body: CreatePricingRequestBody,
): Promise<PricingRequest> {
  const { data } = await api.post<unknown>(BASE, body);
  return pricingRequestSchema.parse(data);
}

/** §2.6: the old revision becomes SUPERSEDED, the answer is the new one (AWAITING_ROUTE, or COSTED when reused). */
export async function revisePricingRequest(
  id: string,
  body: PricingRequestBody & { requestId: string; version: number; revisionReason: string },
): Promise<PricingRequest> {
  const { data } = await api.post<unknown>(pricingRequestPath(id, "/revisions"), body);
  return pricingRequestSchema.parse(data);
}

export type ReasonBody = { version: number; reason: string };
export type PricingRequestEndpoint = "cancellation" | "route-return" | "cost-return";

/** §2.7 cancel, §2.8 return to Sale from routing / costing — the same body and answer. */
export async function endPricingRequestStep(
  id: string,
  endpoint: PricingRequestEndpoint,
  body: ReasonBody,
): Promise<PricingRequest> {
  const { data } = await api.post<unknown>(pricingRequestPath(id, `/${endpoint}`), body);
  return pricingRequestSchema.parse(data);
}

export async function getRoutingView(id: string, signal?: AbortSignal): Promise<RoutingView> {
  const { data } = await api.get<unknown>(pricingRequestPath(id, "/routing"), { signal });
  return routingViewSchema.parse(data);
}

export interface LockRouteBody {
  version: number;
  warehouseId: string;
  productionNote: string | null;
  lines: { lineId: string; producerId: string }[];
}

export async function lockRoute(id: string, body: LockRouteBody): Promise<PricingRequest> {
  const { data } = await api.put<unknown>(pricingRequestPath(id, "/route"), body);
  return pricingRequestSchema.parse(data);
}

/** §6.1: idempotent — a second press answers the same DRAFT quote. */
export async function drawQuote(id: string): Promise<DrawnQuote> {
  const { data } = await api.post<unknown>(pricingRequestPath(id, "/quote"), {});
  return drawnQuoteSchema.parse(data);
}
