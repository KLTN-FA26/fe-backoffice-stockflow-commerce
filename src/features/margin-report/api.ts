/**
 * Báo cáo biên — API (BE `MarginReportController`, `/reports/margins`; mọi đường đều `reporting-margins:READ`, phạm vi
 * ALL, BE kiểm lại). Parse tại biên.
 */

import { api } from "@/lib/api/client";
import { getFile } from "@/lib/api/file-download";

import { marginQuery } from "./selectors";
import { marginRowsReportSchema, marginSummarySchema } from "./schemas";

import type { ListQueryParams } from "@/lib/api/query-factory";
import type { MarginFilter } from "./selectors";
import type { MarginRowsPage, MarginSummary } from "./types";

const BASE = "/reports/margins";
const XLSX_ACCEPT =
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, application/json";

/** Đường của danh sách / file theo cơ sở: `QUOTES` → `/quotes`, `ORDERS` → `/orders`. */
const listPath = (filter: MarginFilter) =>
  `${BASE}/${filter.basis === "QUOTES" ? "quotes" : "orders"}`;

export interface MarginRowsParams extends ListQueryParams, MarginFilter {
  page: number;
  size: number;
}

/** `GET /reports/margins/quotes|orders` — mới nhất trước (`sentAt` / `convertedAt`), size 1..200. */
export async function listMarginRows(
  params: MarginRowsParams,
  signal?: AbortSignal,
): Promise<MarginRowsPage> {
  const { page, size, ...filter } = params;
  const { data } = await api.get<unknown>(listPath(filter), {
    params: marginQuery(filter, { page, size }),
    signal,
  });
  return marginRowsReportSchema.parse(data);
}

/** Số tổng không phân trang: chỉ bộ lọc. */
export type MarginSummaryParams = MarginFilter;

/** `GET /reports/margins/summary?basis=` — tổng của mọi dòng của bộ lọc, theo vùng / Sale / loại in. */
export async function getMarginSummary(
  params: MarginSummaryParams,
  signal?: AbortSignal,
): Promise<MarginSummary> {
  const { data } = await api.get<unknown>(`${BASE}/summary`, {
    params: marginQuery(params, { withBasis: true }),
    signal,
  });
  return marginSummarySchema.parse(data);
}

/** `GET /reports/margins/quotes|orders/export` — XLSX cả bộ lọc (422 `EXPORT_TOO_LARGE` quá 50.000 dòng). */
export function exportMarginRows(filter: MarginFilter, fallbackName: string) {
  return getFile(
    `${listPath(filter)}/export?${marginQuery(filter).toString()}`,
    fallbackName,
    undefined,
    XLSX_ACCEPT,
  );
}
