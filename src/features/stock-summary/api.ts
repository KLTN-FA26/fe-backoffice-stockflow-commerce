/**
 * Xuất–nhập–tồn — API (BE `StockSummaryReportController`, `/reports/stock-summary`; quyền `reporting-stock-summary`).
 * Parse tại biên. BE re-check quyền và phạm vi kho (Quản lý kho chỉ kho mình — 403 `OUT_OF_DATA_SCOPE`).
 */

import { api } from "@/lib/api/client";
import { getFile } from "@/lib/api/file-download";

import { stockSummaryQuery } from "./selectors";
import { stockSummaryLinePageSchema, stockSummaryResponseSchema } from "./schemas";

import type { ListQueryParams, PaginatedResponse } from "@/lib/api/query-factory";
import type { StockSummaryFilter } from "./selectors";
import type { StockSummaryLine, StockSummaryPage } from "./types";

const BASE = "/reports/stock-summary";
const XLSX_ACCEPT =
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, application/json";

export interface StockSummaryParams extends ListQueryParams, StockSummaryFilter {
  page: number;
  size: number;
}

/** `GET /reports/stock-summary` — một dòng mỗi kho × SKU × khách; kỳ tối đa 366 ngày. */
export async function getStockSummary(
  params: StockSummaryParams,
  signal?: AbortSignal,
): Promise<StockSummaryPage> {
  const { page, size, ...filter } = params;
  const query = stockSummaryQuery(filter, { page, size });
  const { data } = await api.get<unknown>(BASE, { params: query, signal });
  return stockSummaryResponseSchema.parse(data);
}

export interface StockSummaryLineParams extends ListQueryParams {
  warehouseId: string;
  sku: string;
  from: string;
  to: string;
  page: number;
  size: number;
}

/** §C-R R-1 `GET /reports/stock-summary/lines` — các dòng sổ của MỘT ô kho × SKU trong kỳ, cũ nhất trước. */
export async function listStockSummaryLines(
  params: StockSummaryLineParams,
  signal?: AbortSignal,
): Promise<PaginatedResponse<StockSummaryLine>> {
  const query = new URLSearchParams({
    warehouseId: params.warehouseId,
    sku: params.sku,
    from: params.from,
    to: params.to,
    page: String(Math.max(0, params.page)),
    size: String(params.size),
  });
  const { data } = await api.get<unknown>(`${BASE}/lines`, { params: query, signal });
  return stockSummaryLinePageSchema.parse(data);
}

/** Excel cả bộ lọc (không theo trang) — `reporting-stock-summary:EXPORT`. */
export function exportStockSummary(filter: StockSummaryFilter, fallbackName: string) {
  return getFile(
    `${BASE}/export?${stockSummaryQuery(filter).toString()}`,
    fallbackName,
    undefined,
    XLSX_ACCEPT,
  );
}
