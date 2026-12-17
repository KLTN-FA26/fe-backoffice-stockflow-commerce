/**
 * Cost requests — API (BE `CostRequestController`; `GET /cost-requests/by-quote-request/{id}` and the request
 * comparison are under `sales-cost-sheets:READ`). Parsed once here.
 */

import { z } from "zod";

import { PAGE_SIZE } from "@/constants";
import { api } from "@/lib/api/client";

import {
  costComparisonDtoSchema,
  costRequestDtoSchema,
  costRequestPageDtoSchema,
  quoteRequestEntryDtoSchema,
} from "./request-schemas";

import type { ListQueryParams, PaginatedResponse } from "@/lib/api/query-factory";
import type { CostComparison, CostRequest, CostRequestStatus, QuoteRequestEntry } from "./types";

const BASE = "/cost-requests";
const path = (id: string, suffix = "") => `${BASE}/${encodeURIComponent(id)}${suffix}`;

export interface ListCostRequestParams extends ListQueryParams {
  page?: number;
  size?: number;
  sort?: string;
  status?: CostRequestStatus;
  overdue?: boolean;
  customerId?: string;
}

/** The queue; Sales Staff see only the customers they act for (the BE scopes it). */
export async function listCostRequests(
  params: ListCostRequestParams,
  signal?: AbortSignal,
): Promise<PaginatedResponse<CostRequest>> {
  const { page = 0, size = PAGE_SIZE.md, sort, status, overdue, customerId } = params;
  const query = new URLSearchParams({ page: String(Math.max(0, page)), size: String(size) });
  if (sort) query.set("sort", sort);
  if (status) query.set("status", status);
  if (overdue !== undefined) query.set("overdue", String(overdue));
  if (customerId) query.set("customerId", customerId);
  const { data } = await api.get<unknown>(BASE, { params: query, signal });
  return costRequestPageDtoSchema.parse(data);
}

/** `CostRequestRequests.Ask`: joins the SKU's open request or opens one. */
export interface AskCostBody {
  sku: string;
  cartons: number[];
  quoteId?: string;
}

export async function askCost(body: AskCostBody): Promise<CostRequest> {
  const { data } = await api.post<unknown>(BASE, body);
  return costRequestDtoSchema.parse(data);
}

export async function cancelCostRequest(input: {
  id: string;
  version: number;
  reason: string;
}): Promise<CostRequest> {
  const { data } = await api.post<unknown>(path(input.id, "/cancellation"), {
    version: input.version,
    reason: input.reason,
  });
  return costRequestDtoSchema.parse(data);
}

export async function getRequestComparison(
  id: string,
  signal?: AbortSignal,
): Promise<CostComparison> {
  const { data } = await api.get<unknown>(path(id, "/comparison"), { signal });
  return costComparisonDtoSchema.parse(data);
}

/** Every SKU a quote request waits a cost for, each with its request and sheets. */
export async function listQuoteRequestEntries(
  quoteRequestId: string,
  signal?: AbortSignal,
): Promise<QuoteRequestEntry[]> {
  const { data } = await api.get<unknown>(
    path("by-quote-request", `/${encodeURIComponent(quoteRequestId)}`),
    {
      signal,
    },
  );
  return z.array(quoteRequestEntryDtoSchema).parse(data);
}
