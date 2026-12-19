/** Đổi phương án — API (HOP-DONG-API 18/12 §5). Parse một lần ở đây. */

import { PAGE_SIZE } from "@/constants";
import { api } from "@/lib/api/client";

import { pricingRequestPath } from "./api";
import { routeChangePageSchema, routeChangeSchema } from "./routing-schemas";

import type { ListQueryParams, PaginatedResponse } from "@/lib/api/query-factory";
import type { RouteChange, RouteChangeStatus } from "./types";

const BASE = "/route-changes";
const path = (id: string, suffix = "") => `${BASE}/${encodeURIComponent(id)}${suffix}`;

export interface ListRouteChangeParams extends ListQueryParams {
  page?: number;
  size?: number;
  status?: RouteChangeStatus | null;
  pricingRequestId?: string | null;
}

export async function listRouteChanges(
  params: ListRouteChangeParams,
  signal?: AbortSignal,
): Promise<PaginatedResponse<RouteChange>> {
  const { page = 0, size = PAGE_SIZE.md, status, pricingRequestId } = params;
  const query = new URLSearchParams({ page: String(Math.max(0, page)), size: String(size) });
  if (status) query.set("status", status);
  if (pricingRequestId) query.set("pricingRequestId", pricingRequestId);
  const { data } = await api.get<unknown>(BASE, { params: query, signal });
  return routeChangePageSchema.parse(data);
}

export async function getRouteChange(id: string, signal?: AbortSignal): Promise<RouteChange> {
  const { data } = await api.get<unknown>(path(id), { signal });
  return routeChangeSchema.parse(data);
}

export interface AskRouteChangeBody {
  version: number;
  warehouseId: string | null;
  lines: { lineId: string; producerId: string }[];
  reason: string;
}

export async function askRouteChange(
  pricingRequestId: string,
  body: AskRouteChangeBody,
): Promise<RouteChange> {
  const { data } = await api.post<unknown>(
    pricingRequestPath(pricingRequestId, "/route-changes"),
    body,
  );
  return routeChangeSchema.parse(data);
}

export interface CostRouteChangeBody {
  version: number;
  validUntil: string | null;
  note: string | null;
  lines: { lineId: string; unitCost: number }[];
}

export async function costRouteChange(id: string, body: CostRouteChangeBody): Promise<RouteChange> {
  const { data } = await api.post<unknown>(path(id, "/costing"), body);
  return routeChangeSchema.parse(data);
}

export type RouteChangeDecision = "approval" | "rejection" | "withdrawal";

/** Approve takes an optional note; reject and withdraw take a required reason (1-500). */
export async function decideRouteChange(
  id: string,
  decision: RouteChangeDecision,
  body: { version: number; note?: string; reason?: string },
): Promise<RouteChange> {
  const { data } = await api.post<unknown>(path(id, `/${decision}`), body);
  return routeChangeSchema.parse(data);
}
