/**
 * Lãi / lỗ vận chuyển — API (BE `GET /reports/freight-pnl`, quyền `reporting-freight-pnl:READ`). Parse tại biên; BE
 * kiểm lại quyền.
 */

import { FREIGHT_PNL_API } from "@/constants/labels-freight-pnl";
import { api } from "@/lib/api/client";

import { freightPnlResponseSchema } from "./schemas";
import { freightPnlQuery } from "./selectors";

import type { ListQueryParams } from "@/lib/api/query-factory";
import type { FreightPnlFilter } from "./selectors";
import type { FreightPnlPage } from "./types";

export interface FreightPnlParams extends ListQueryParams, FreightPnlFilter {
  page: number;
  size: number;
  /** `key,asc|desc` of `FREIGHT_PNL_SORTABLE`; absent = the BE's own order (the worst margin first). */
  sort?: string | undefined;
}

/** `GET /reports/freight-pnl` — một dòng mỗi đơn trong kỳ (theo tháng ký hợp đồng), kèm tổng của cả bộ lọc. */
export async function getFreightPnl(
  params: FreightPnlParams,
  signal?: AbortSignal,
): Promise<FreightPnlPage> {
  const { page, size, sort, ...filter } = params;
  const { data } = await api.get<unknown>(FREIGHT_PNL_API, {
    params: freightPnlQuery(filter, { page, size, sort }),
    signal,
  });
  return freightPnlResponseSchema.parse(data);
}
