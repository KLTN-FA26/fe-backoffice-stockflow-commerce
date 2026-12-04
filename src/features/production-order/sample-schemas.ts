/**
 * Vòng mẫu in của Đơn sản xuất, phía back-office (kltn-docs 17 §4.3 bước 9, BR-24; BE `ProductionSampleRoundController`).
 * Mỗi vòng: số vòng, ảnh / video, ngày gửi mẫu vật, kết quả khách trả lời, ghi chú khách, lý do in lại.
 */

import { z } from "zod";

import {
  PRODUCTION_LABELS,
  REPRINT_REASONS,
  SAMPLE_LINE_STATES,
  SAMPLE_ROUND_RESULTS,
} from "@/constants";
import { todayIso } from "@/lib/date-range";

import { productionOrderStatusSchema } from "./schemas";

const S = PRODUCTION_LABELS.sample;

/** Enum khoan dung: giá trị BE thêm sau thành `UNKNOWN`, không làm hỏng cả màn. */
export const lenientEnum = <const T extends readonly [string, ...string[]]>(values: T) =>
  z.enum([...values, "UNKNOWN"]).catch("UNKNOWN");

/** BE `SampleMedia` — byte xem qua `.../view-url`. */
export const sampleMediaDto = z.object({
  id: z.string(),
  fileName: z.string(),
  contentType: z.string(),
  sizeBytes: z.number().int(),
  video: z.boolean(),
  uploadedAt: z.string(),
  /** D137: SKU (dòng Đơn sản xuất) tệp chụp; vắng = ảnh chung của vòng cũ, trước khi duyệt theo SKU. */
  productionOrderLineId: z.string().nullish(),
});

/** BE `SampleRoundSku` (D137): một SKU của vòng — ảnh của nó (kể cả ảnh chung cũ) và câu trả lời của khách. */
export const sampleRoundSkuDto = z.object({
  productionOrderLineId: z.string(),
  sku: z.string(),
  name: z.string().nullish(),
  /** Vắng khi còn chờ khách. */
  answer: lenientEnum(SAMPLE_ROUND_RESULTS).nullish(),
  note: z.string().nullish(),
  answeredAt: z.string().nullish(),
  media: z.array(sampleMediaDto).default([]),
});

/** BE `SampleLineState` (D137): mọi SKU của Đơn sản xuất và mẫu của nó đang ở đâu. */
export const sampleLineStateDto = z.object({
  productionOrderLineId: z.string(),
  sku: z.string(),
  name: z.string().nullish(),
  cartons: z.number().int(),
  state: lenientEnum(SAMPLE_LINE_STATES),
  approvedInRound: z.number().int().nullish(),
});

/** BE `SampleRound`. `result` vắng khi vòng còn chờ khách. */
export const sampleRoundDto = z.object({
  id: z.string(),
  roundNo: z.number().int(),
  reprintReason: z.enum(REPRINT_REASONS).nullish(),
  /** Tính vào số lần in mẫu miễn phí (không phải PRINT_DEFECT). */
  counted: z.boolean(),
  physicalSampleSentOn: z.string().nullish(),
  openedBy: z.string(),
  openedAt: z.string(),
  result: z.enum(SAMPLE_ROUND_RESULTS).nullish(),
  customerNote: z.string().nullish(),
  answeredBy: z.string().nullish(),
  answeredAt: z.string().nullish(),
  media: z.array(sampleMediaDto).default([]),
  openedByName: z.string().nullish(),
  answeredByName: z.string().nullish(),
  /** D137: các SKU vòng này cho khách xem. BE cũ không gửi → rỗng, màn hiện ảnh như trước. */
  skus: z.array(sampleRoundSkuDto).default([]),
});

/** BE `SampleRounds`: các vòng + số lần miễn phí của hợp đồng (14 BR-18) so với số vòng đã tính. */
export const sampleRoundsDto = z.object({
  productionOrderId: z.string(),
  code: z.string(),
  status: productionOrderStatusSchema,
  sampleApprovalRequired: z.boolean(),
  version: z.number().int(),
  /** Vắng khi hợp đồng không còn. */
  freeSampleRounds: z.number().int().nullish(),
  countedRounds: z.number().int(),
  /** Vượt số lần miễn phí → cảnh báo Điều phối sản xuất và Sale, không chặn (BR-24). */
  freeRoundsExceeded: z.boolean(),
  waitingRoundId: z.string().nullish(),
  rounds: z.array(sampleRoundDto).default([]),
  /** D137: mọi SKU của đơn và trạng thái mẫu — nguồn để gắn SKU cho tệp tải lên. */
  lines: z.array(sampleLineStateDto).default([]),
});

export const sampleMediaLinkDto = z.object({ url: z.string(), expiresAt: z.string().nullish() });

/**
 * Form mở vòng (BE `OpenSampleRoundRequest`): vòng 1 không có lý do in lại; vòng sau bắt buộc lý do (BR-24 — Điều
 * phối sản xuất phân loại). Ngày gửi mẫu vật tuỳ chọn, không sau hôm nay.
 */
export function openRoundInput(reprint: boolean) {
  return z.object({
    reprintReason: z
      .enum(REPRINT_REASONS)
      .nullable()
      .refine((reason) => !reprint || reason !== null, S.reasonRequired),
    physicalSampleSentOn: z
      .string()
      .refine(
        (value) => value === "" || value <= todayIso(),
        PRODUCTION_LABELS.sample.physicalFuture,
      ),
  });
}

/** Ngày gửi mẫu vật của vòng đang chờ — bắt buộc, không sau hôm nay. */
export const physicalSampleInput = z.object({
  sentOn: z
    .string()
    .min(1, S.sentOnRequired)
    .refine((value) => value <= todayIso(), PRODUCTION_LABELS.sample.physicalFuture),
});

export type SampleMedia = z.infer<typeof sampleMediaDto>;
export type SampleRound = z.infer<typeof sampleRoundDto>;
export type SampleRoundSku = z.infer<typeof sampleRoundSkuDto>;
export type SampleLine = z.infer<typeof sampleLineStateDto>;
export type SampleRounds = z.infer<typeof sampleRoundsDto>;
export type OpenRoundValues = z.infer<ReturnType<typeof openRoundInput>>;
export type PhysicalSampleValues = z.infer<typeof physicalSampleInput>;
