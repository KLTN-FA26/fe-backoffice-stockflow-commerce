/**
 * Shipping — API chuyến xe (BE `DispatchController`; mọi chuyến là một xe của kế hoạch xếp xe, chỉ giao nguyên chuyến —
 * docs 09 BR-08). Base `/api/v1` đã nằm trong axios client. Xem: `fulfillment-shipments:READ`; đặt xe, quét, bàn giao
 * `fulfillment-dispatch:UPDATE`. Đặt xe, tài xế, mốc hành trình ở `ftl-api.ts`; bộ chứng từ, biên bản PDF / Excel, Thử quét,
 * gỡ lô khỏi xe ở `handover-docs-api.ts`; mã vận đơn ở `waybill-api.ts`.
 *
 *   GET  /fulfillment/loads?warehouseId&status&carrierId&search&page&size   → PageResponse<LoadRow>
 *   GET  /fulfillment/loads/{id}            → Load (các lô, kiện, kiện nào đã lên xe, `version`)
 *   GET  /fulfillment/loads/{id}/manifest   → Manifest (biên bản để in)
 *   POST /fulfillment/loads/{id}/handover {version, printId, confirmedDocuments, note?} (SPEC 04/12/2026 — không quét,
 *        không ký trên máy: in bộ chứng từ rồi tick đủ)
 * Lỗi: 404 LOAD_NOT_FOUND; 409 INVALID_LOAD_TRANSITION, OPTIMISTIC_LOCK, LOAD_EMPTY, LOAD_WAYBILL_MISSING,
 * LOAD_DRIVER_MISSING, LOAD_PLATE_MISSING, LOAD_DOCUMENTS_NOT_PRINTED, LOAD_DOCUMENTS_OUTDATED,
 * LOAD_DOCUMENTS_NOT_CONFIRMED, LABEL_REPRINT_NEEDED, LOAD_HANDOVER_BLOCKED… (xem `errors.ts`).
 */

import { PAGE_SIZE } from "@/constants";
import { api } from "@/lib/api/client";

import { beLoadPageSchema, beLoadSchema, beManifestSchema } from "./load-schemas";

import type { LoadStatus } from "@/constants";
import type { ListQueryParams, PaginatedResponse } from "@/lib/api/query-factory";
import type { HandoverLoadInput, Load, LoadRow, Manifest } from "./types";

export const LOADS_PATH = "/fulfillment/loads";

export const loadPath = (id: string) => `${LOADS_PATH}/${encodeURIComponent(id)}`;

export interface ListLoadParams extends ListQueryParams {
  page?: number;
  size?: number;
  warehouseId?: string;
  /** BE nhận MỘT trạng thái. */
  status?: LoadStatus;
  carrierId?: string;
  /** So khớp mã chuyến / biển số xe / mã kế hoạch xếp xe. */
  search?: string;
}

export async function listLoads(
  params: ListLoadParams,
  signal?: AbortSignal,
): Promise<PaginatedResponse<LoadRow>> {
  const { data } = await api.get<unknown>(LOADS_PATH, {
    params: {
      page: Math.max(0, params.page ?? 0),
      size: params.size ?? PAGE_SIZE.md,
      warehouseId: params.warehouseId || undefined,
      status: params.status || undefined,
      carrierId: params.carrierId || undefined,
      search: params.search?.trim() || undefined,
    },
    signal,
  });
  return beLoadPageSchema.parse(data);
}

export async function getLoad(id: string, signal?: AbortSignal): Promise<Load> {
  const { data } = await api.get<unknown>(loadPath(id), { signal });
  return beLoadSchema.parse(data);
}

/** Biên bản để in (docs 09 §3 "Biên bản bàn giao", §4.2 bước 8): chuyến, hãng, xe, mã vận đơn, lô, người nhận, kiện. */
export async function getManifest(id: string, signal?: AbortSignal): Promise<Manifest> {
  const { data } = await api.get<unknown>(`${loadPath(id)}/manifest`, { signal });
  return beManifestSchema.parse(data);
}

/**
 * Xác nhận bàn giao MỘT xe bằng bộ chứng từ đã in (BR-15, BR-18, BR-37): chuyến DISPATCHED; lô HANDED_OVER ở xe cuối chở
 * nó. Bàn giao là tất cả hoặc không: 409 LOAD_HANDOVER_BLOCKED kèm `details.orders` khi có đơn chưa được phép đi; 409
 * LOAD_DOCUMENTS_* khi chưa in / đã đổi sau lần in / chưa tick đủ. Gọi lại khi đã bàn giao → 200 trả nguyên chuyến.
 */
export async function handoverLoad({
  loadId,
  version,
  printId,
  confirmedDocuments,
  note,
}: HandoverLoadInput): Promise<Load> {
  const { data } = await api.post<unknown>(`${loadPath(loadId)}/handover`, {
    version,
    printId,
    confirmedDocuments,
    note: note?.trim() || undefined,
  });
  return beLoadSchema.parse(data);
}
