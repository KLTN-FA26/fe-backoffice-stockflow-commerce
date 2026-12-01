/**
 * Lãi lỗ vận chuyển — API (BE `reporting` `FreightPnlReportController`, HOP-DONG-API §3.5 R1, quyền
 * `reporting-freight-pnl:READ`). Chỉ đọc; parse tại biên.
 *
 *   GET /reports/freight-pnl?from=&to=&customerId=&page=&size=  → FreightPnlResponse
 *       400 khi `to − from` > 366 ngày; 404 CUSTOMER_NOT_FOUND khi khách lọc không còn
 */

import { FREIGHT_API } from "@/constants/freight";

import { api } from "@/lib/api/client";

import { freightPnlResponseSchema } from "./schemas";
import { freightPnlQuery } from "./selectors";

import type { ListQueryParams } from "@/lib/api/query-factory";
import type { FreightPnlFilter, FreightPnlPage } from "./types";

export interface FreightPnlParams extends ListQueryParams, FreightPnlFilter {
  page: number;
  size: number;
}

export async function getFreightPnl(
  params: FreightPnlParams,
  signal?: AbortSignal,
): Promise<FreightPnlPage> {
  const { page, size, ...filter } = params;
  const { data } = await api.get<unknown>(FREIGHT_API.pnl, {
    params: freightPnlQuery(filter, { page, size }),
    signal,
  });
  return freightPnlResponseSchema.parse(data);
}
