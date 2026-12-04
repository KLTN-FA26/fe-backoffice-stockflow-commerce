/** Xuất–nhập–tồn — query hooks. */

import { createListQuery, createQueryKeys } from "@/lib/api/query-factory";

import { getStockSummary, listStockSummaryLines } from "./api";

import type { StockSummaryLineParams, StockSummaryParams } from "./api";
import type { StockSummaryLine, StockSummaryPage, StockSummaryRow } from "./types";

export const stockSummaryKeys = createQueryKeys<StockSummaryParams>("stock-summary");
export const stockSummaryLineKeys = createQueryKeys<StockSummaryLineParams>("stock-summary-lines");

export const useStockSummary = createListQuery<
  StockSummaryRow,
  StockSummaryParams,
  StockSummaryPage
>(stockSummaryKeys, getStockSummary);

export const useStockSummaryLines = createListQuery<StockSummaryLine, StockSummaryLineParams>(
  stockSummaryLineKeys,
  listStockSummaryLines,
);
