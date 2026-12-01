/** Lãi lỗ vận chuyển — query hook (chỉ đọc). */

import { createListQuery, createQueryKeys } from "@/lib/api/query-factory";

import { getFreightPnl } from "./api";

import type { FreightPnlParams } from "./api";
import type { FreightPnlPage, FreightPnlRow } from "./types";

export const freightPnlKeys = createQueryKeys<FreightPnlParams>("freight-pnl");

export const useFreightPnl = createListQuery<FreightPnlRow, FreightPnlParams, FreightPnlPage>(
  freightPnlKeys,
  getFreightPnl,
);
