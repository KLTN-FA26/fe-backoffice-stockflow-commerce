/**
 * Lập đơn sản xuất, base `/api/v1` (BE `ProductionOrderController`):
 *
 *   GET  /production-orders/workshop-options?salesOrderId&batchSeq | ?cardId   (production-orders:CREATE)
 *   POST /production-orders {salesOrderId, deliveryBatchSeq, workshopId?, lines?}        (:CREATE)
 *   POST /production-orders/make-ups {cardId, workshopId?, lines?}                       (:CREATE)
 *   GET  /production-orders/{id}/write-offs                                              (:READ)
 *   POST /production-orders/{id}/replacements {adjustmentIds, workshopId?}               (:CREATE)
 *
 * 409 chung: WORKSHOP_CHOICE_REQUIRED (kho nhiều xưởng mà chưa chọn), WORKSHOP_CANNOT_PRINT, WORKSHOP_INACTIVE,
 * WAREHOUSE_CANNOT_PRINT, PRODUCTION_ORDER_NOTHING_SHORT, PRODUCTION_ORDER_EXCEEDS_SHORTAGE.
 */

import { api } from "@/lib/api/client";

import { orderPath, PRODUCTION_ORDERS_PATH } from "./api";
import { productionOrderDto } from "./schemas";
import { workshopOptionsDto, writeOffsDto } from "./workshop-choice-schemas";

import type { ProductionOrder } from "./types";
import type {
  DrawUpInput,
  DrawUpMakeUpInput,
  DrawUpReplacementInput,
  WorkshopOption,
  WorkshopOptionsOf,
  WriteOff,
} from "./workshop-choice-schemas";

export async function getWorkshopOptions(
  of: WorkshopOptionsOf,
  signal?: AbortSignal,
): Promise<WorkshopOption[]> {
  const { data } = await api.get<unknown>(`${PRODUCTION_ORDERS_PATH}/workshop-options`, {
    params: of,
    signal,
  });
  return workshopOptionsDto.parse(data);
}

export async function drawUpProductionOrder(input: DrawUpInput): Promise<ProductionOrder> {
  const { data } = await api.post<unknown>(PRODUCTION_ORDERS_PATH, input);
  return productionOrderDto.parse(data);
}

export async function drawUpMakeUp(input: DrawUpMakeUpInput): Promise<ProductionOrder> {
  const { data } = await api.post<unknown>(`${PRODUCTION_ORDERS_PATH}/make-ups`, input);
  return productionOrderDto.parse(data);
}

export async function listWriteOffs(id: string, signal?: AbortSignal): Promise<WriteOff[]> {
  const { data } = await api.get<unknown>(orderPath(id, "/write-offs"), { signal });
  return writeOffsDto.parse(data);
}

export async function drawUpReplacement({
  id,
  ...body
}: DrawUpReplacementInput): Promise<ProductionOrder> {
  const { data } = await api.post<unknown>(orderPath(id, "/replacements"), body);
  return productionOrderDto.parse(data);
}
