/**
 * Chọn xưởng khi lập đơn sản xuất (ADR-0023; kltn-docs 17 §4.3 bước 6, §4.13, §4.16) — BE `ProductionOrderController`:
 * `GET /workshop-options`, `GET /{id}/write-offs`, body của `POST` lập đơn, lập bù và lập đơn giao bù.
 */

import { z } from "zod";

/** BE `WorkshopOptionsService.OptionLine`: dòng đợt còn thiếu, xưởng in được không, có giữ khuôn không. */
export const workshopOptionLineDto = z.object({
  orderLineId: z.string(),
  sku: z.string(),
  lackingCartons: z.number().int(),
  printable: z.boolean(),
  keepsPlates: z.boolean(),
  /** Vắng khi xưởng chưa in mã này lần nào. */
  lastPrintedAt: z.string().nullish(),
});

/** BE `WorkshopOptionsService.Option`: một xưởng đang dùng của kho đơn bán — dữ kiện, không xếp hạng, không gợi ý. */
export const workshopOptionDto = z.object({
  workshopId: z.string(),
  workshopCode: z.string(),
  workshopName: z.string(),
  standardLeadDays: z.number().int(),
  lines: z.array(workshopOptionLineDto).default([]),
});

export const workshopOptionsDto = z.array(workshopOptionDto);

/** BE `WriteOffResponse`: một thùng đã ghi hỏng của đơn; `madeUpBy` là mã đơn đã bù. */
export const writeOffDto = z.object({
  adjustmentId: z.string(),
  adjustmentNumber: z.string(),
  sku: z.string(),
  stockPackageId: z.string(),
  lpn: z.string(),
  postedAt: z.string(),
  madeUpBy: z.string().nullish(),
});

export const writeOffsDto = z.array(writeOffDto);

export type WorkshopOption = z.infer<typeof workshopOptionDto>;
export type WorkshopOptionLine = z.infer<typeof workshopOptionLineDto>;
export type WriteOff = z.infer<typeof writeOffDto>;

/** Đợt giao, hoặc thẻ giao thiếu có phần giao bù — BE nhận đúng một trong hai. */
export type WorkshopOptionsOf = { salesOrderId: string; batchSeq: number } | { cardId: string };

/** Phần giao một xưởng. Kho có một xưởng đang dùng thì không gửi gì (BE lấy xưởng đó, mọi thùng còn thiếu). */
export interface WorkshopChoiceBody {
  workshopId?: string;
  lines?: { orderLineId: string; cartons: number }[];
}

/** Lập từ đợt giao còn thiếu (BR-05): BE tự điền dòng, kho nhận, ngày cần hàng, cờ duyệt mẫu. */
export interface DrawUpInput extends WorkshopChoiceBody {
  salesOrderId: string;
  deliveryBatchSeq: number;
}

/** Lập cho phần giao bù của thẻ giao thiếu (17 §4.16). */
export interface DrawUpMakeUpInput extends WorkshopChoiceBody {
  cardId: string;
}

/** Lập bù thùng hỏng (17 §4.13): số thùng lấy từ các phiếu ghi hỏng, chỉ chọn xưởng. */
export interface DrawUpReplacementInput {
  id: string;
  adjustmentIds: string[];
  workshopId?: string;
}
