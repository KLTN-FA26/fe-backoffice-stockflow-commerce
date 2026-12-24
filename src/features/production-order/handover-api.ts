/**
 * Bàn giao thùng đã in cho kho đếm (kltn-docs 17 §4.3 bước 11, 03 §4.1), base `/api/v1` — BE `ProductionHandoverController`:
 *
 *   POST /goods-receipts/production/handovers {productionOrderId, lines, note?}   → phiếu nhập nháp chờ kho đếm
 *   POST /goods-receipts/{receiptId}/handover-withdrawal                          → phiếu huỷ, thùng về lại phần phải làm
 *
 * Cả hai cần `production-handovers:CREATE`. 409: HANDOVER_EXCEEDS_PRODUCTION_ORDER (`lines[i].cartons`),
 * PRODUCTION_ORDER_NOT_RECEIVABLE, HANDOVER_COUNTING_STARTED (kho đã đếm), INVALID_RECEIPT_TRANSITION (phiếu xong).
 */

import { z } from "zod";

import { api } from "@/lib/api/client";

/** Phần `GoodsReceiptResponse` màn Đơn sản xuất cần — feature không import chéo `receipt`, zod bỏ field thừa. */
const handoverReceiptDto = z.object({ id: z.string(), number: z.string() });

export type HandoverReceipt = z.infer<typeof handoverReceiptDto>;

/** Body BE `ProductionHandoverRequest`. */
export interface HandOverInput {
  productionOrderId: string;
  lines: { productionOrderLineId: string; cartons: number }[];
  note?: string;
}

export async function handOverCartons(input: HandOverInput): Promise<HandoverReceipt> {
  const { data } = await api.post<unknown>("/goods-receipts/production/handovers", input);
  return handoverReceiptDto.parse(data);
}

export async function withdrawHandover(receiptId: string): Promise<HandoverReceipt> {
  const { data } = await api.post<unknown>(
    `/goods-receipts/${encodeURIComponent(receiptId)}/handover-withdrawal`,
  );
  return handoverReceiptDto.parse(data);
}
