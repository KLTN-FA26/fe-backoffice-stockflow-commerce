/**
 * Truy xuất lô — API (BE `LotTraceController`, `/inventory/lots`; quyền `inventory-lot-traces:READ`, phạm vi kho).
 * Parse tại biên; BE re-check quyền và kho của người gọi.
 */

import { api } from "@/lib/api/client";

import { lotMovementPageSchema, lotPageSchema, lotTraceSchema } from "./schemas";

import type { ListQueryParams, PaginatedResponse } from "@/lib/api/query-factory";
import type { Lot, LotMovement, LotTrace } from "./types";

const BASE = "/inventory/lots";
const one = (id: string, suffix = "") => `${BASE}/${encodeURIComponent(id)}${suffix}`;

/** Bộ lọc danh sách — đúng tên tham số BE; `orderId` mới ở L-1 (lô có khoản giữ hoặc dòng sổ của đơn). */
export interface LotListParams extends ListQueryParams {
  sku?: string;
  lotNumber?: string;
  warehouseId?: string;
  from?: string;
  to?: string;
  orderId?: string;
  page: number;
  size: number;
}

const FILTER_KEYS = ["sku", "lotNumber", "warehouseId", "from", "to", "orderId"] as const;

export async function listLots(
  params: LotListParams,
  signal?: AbortSignal,
): Promise<PaginatedResponse<Lot>> {
  const query = new URLSearchParams();
  for (const key of FILTER_KEYS) {
    const value = params[key];
    if (value) query.set(key, value);
  }
  query.set("page", String(Math.max(0, params.page)));
  query.set("size", String(params.size));
  const { data } = await api.get<unknown>(BASE, { params: query, signal });
  return lotPageSchema.parse(data);
}

/** `GET /inventory/lots/{lotId}?warehouseId` — nguồn gốc, tồn theo vị trí, khoản giữ, đơn đã lấy. */
export async function getLotTrace(
  input: { lotId: string; warehouseId?: string },
  signal?: AbortSignal,
): Promise<LotTrace> {
  const params = input.warehouseId ? { warehouseId: input.warehouseId } : undefined;
  const { data } = await api.get<unknown>(one(input.lotId), { params, signal });
  return lotTraceSchema.parse(data);
}

/**
 * `GET /inventory/lots/{lotId}/movements?warehouseId` — sổ biến động của lô, cùng kho với phần tổng quan khi trang chi
 * tiết mở theo một kho (BE thu hẹp theo kho như `GET /{lotId}`).
 */
export async function listLotMovements(
  input: { lotId: string; warehouseId?: string; page: number; size: number },
  signal?: AbortSignal,
): Promise<PaginatedResponse<LotMovement>> {
  const params: Record<string, string> = {
    page: String(Math.max(0, input.page)),
    size: String(input.size),
  };
  if (input.warehouseId) params.warehouseId = input.warehouseId;
  const { data } = await api.get<unknown>(one(input.lotId, "/movements"), { params, signal });
  return lotMovementPageSchema.parse(data);
}
