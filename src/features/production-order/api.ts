/**
 * Đơn sản xuất (kltn-docs 17 §4.3, §5.3; ADR-0023), base `/api/v1` — BE `ProductionOrderController` + `…DispatchController`:
 *
 *   GET  /production-orders?warehouseId&workshopId&status&salesOrderId&page&size&sort  (production-orders:READ)
 *   GET  /production-orders/{id}                     → có `history`
 *   Lập đơn, đơn giao bù, đơn bù thùng hỏng          → `workshop-choice-api.ts`
 *   PUT  /production-orders/{id}                     sửa nháp (:UPDATE; 409 PRODUCTION_ORDER_EXCEEDS_SHORTAGE)
 *   POST …/sending {version}                 ghi trong hệ thống, không gửi mail (409 PRINT_FILE_*, …_CANNOT_PRINT)
 *   POST …/acceptance {version, expectedCompletionDate, note?}
 *   POST …/production-start {version, expectedCompletionDate?} · PUT …/expected-completion-date
 *   POST …/cancellation · …/closing {version, reason}                     (:UPDATE)
 *   GET  …/slip → DownloadLink  (production-dispatch:READ)
 *
 * Chốt lại 2026-11-20 (docs 17 §4.3 bước 7, BR-23; BE V20261213000100): bỏ bước duyệt — `/submission`, `/approval`,
 * `/return` và quyền `production-orders:APPROVE` không còn.
 */

import { PAGE_SIZE } from "@/constants";
import { api } from "@/lib/api/client";

import {
  downloadLinkDto,
  productionOrderDto,
  productionOrderPageDto,
  productionReceiptPageDto,
  salesOrderBatchesDto,
  salesOrderLinesDto,
} from "./schemas";

import type { ListQueryParams, PaginatedResponse } from "@/lib/api/query-factory";
import type {
  AcceptInput,
  EditInput,
  ExpectedDateInput,
  ProductionOrder,
  ProductionOrderStatusValue,
  ProductionReceiptRow,
  ReasonInput,
  SalesOrderBatches,
  SalesOrderLines,
  VersionInput,
} from "./types";

export const PRODUCTION_ORDERS_PATH = "/production-orders";
export const orderPath = (id: string, tail = "") =>
  `${PRODUCTION_ORDERS_PATH}/${encodeURIComponent(id)}${tail}`;

export interface ListProductionOrderParams extends ListQueryParams {
  status?: ProductionOrderStatusValue;
  workshopId?: string;
  warehouseId?: string;
  salesOrderId?: string;
}

export async function listProductionOrders(
  params: ListProductionOrderParams,
  signal?: AbortSignal,
): Promise<PaginatedResponse<ProductionOrder>> {
  const { data } = await api.get<unknown>(PRODUCTION_ORDERS_PATH, {
    params: {
      page: Math.max(0, params.page ?? 0),
      size: params.size ?? PAGE_SIZE.md,
      status: params.status || undefined,
      workshopId: params.workshopId || undefined,
      warehouseId: params.warehouseId || undefined,
      salesOrderId: params.salesOrderId || undefined,
      sort: params.sort || undefined,
    },
    signal,
  });
  return productionOrderPageDto.parse(data);
}

export async function getProductionOrder(
  id: string,
  signal?: AbortSignal,
): Promise<ProductionOrder> {
  const { data } = await api.get<unknown>(orderPath(id), { signal });
  return productionOrderDto.parse(data);
}

export async function editProductionOrder({
  id,
  version,
  body,
}: EditInput): Promise<ProductionOrder> {
  const { data } = await api.put<unknown>(orderPath(id), { ...body, version });
  return productionOrderDto.parse(data);
}

const transition =
  <T extends VersionInput>(
    tail: string,
    body: (input: T) => object,
    method: "POST" | "PUT" = "POST",
  ) =>
  async (input: T): Promise<ProductionOrder> => {
    const url = orderPath(input.id, tail);
    const payload = { version: input.version, ...body(input) };
    const { data } =
      method === "PUT"
        ? await api.put<unknown>(url, payload)
        : await api.post<unknown>(url, payload);
    return productionOrderDto.parse(data);
  };

const none = () => ({});
const reason = (input: ReasonInput) => ({ reason: input.reason });
const expected = (input: ExpectedDateInput) => ({
  expectedCompletionDate: input.expectedCompletionDate ?? undefined,
});
// Ghi chú trống thì không gửi (BE: blank → null)
const acceptance = (input: AcceptInput) => ({
  ...expected(input),
  note: input.note?.trim() || undefined,
});

export const sendProductionOrder = transition<VersionInput>("/sending", none);
export const acceptProductionOrder = transition<AcceptInput>("/acceptance", acceptance);
export const changeExpectedCompletion = transition<ExpectedDateInput>(
  "/expected-completion-date",
  expected,
  "PUT",
);
export const startProduction = transition<ExpectedDateInput>("/production-start", expected);
export const cancelProductionOrder = transition<ReasonInput>("/cancellation", reason);
export const closeProductionOrder = transition<ReasonInput>("/closing", reason);

/** Link vài phút tới phiếu PDF đã gửi (404 PRODUCTION_ORDER_SLIP_NOT_FOUND, 409 …_SLIP_MISMATCH). Không lưu, không log. */
export async function getSlipLink(id: string): Promise<string> {
  const { data } = await api.get<unknown>(orderPath(id, "/slip"));
  return downloadLinkDto.parse(data).url;
}

/** Số đơn bán + cửa sổ giao các đợt (`GET /orders/{id}/delivery-batches`, sales-order-delivery-batches:READ). */
export async function getSalesOrderBatches(
  salesOrderId: string,
  signal?: AbortSignal,
): Promise<SalesOrderBatches> {
  const { data } = await api.get<unknown>(
    `/orders/${encodeURIComponent(salesOrderId)}/delivery-batches`,
    { signal },
  );
  return salesOrderBatchesDto.parse(data);
}

/** Dòng đơn bán — thiết kế của từng dòng (`GET /orders/{id}`, sales-orders:READ). */
export async function getSalesOrderLines(
  salesOrderId: string,
  signal?: AbortSignal,
): Promise<SalesOrderLines> {
  const { data } = await api.get<unknown>(`/orders/${encodeURIComponent(salesOrderId)}`, {
    signal,
  });
  return salesOrderLinesDto.parse(data);
}

/** Phiếu nhập của Đơn sản xuất, mới nhất trước (`GET /goods-receipts?productionOrderId=`, goods-receipts:READ). */
export async function listProductionOrderReceipts(
  id: string,
  signal?: AbortSignal,
): Promise<ProductionReceiptRow[]> {
  const { data } = await api.get<unknown>("/goods-receipts", {
    params: { productionOrderId: id, receiptType: "PRODUCTION", page: 0, size: PAGE_SIZE.xl },
    signal,
  });
  return productionReceiptPageDto.parse(data).items;
}
