/**
 * Thẻ "Giao thiếu N thùng" — DTO `ShortfallCardResponse` (hợp đồng API P7 §C; docs 17 §4.16, §5.8) + input "Huỷ bớt"
 * (`POST /orders/{id}/reductions/{reductionId}/reversal`, TT-9).
 *
 * Field vắng (Jackson non_null) → null; enum lạ đọc dễ dãi: trạng thái lạ → "UNKNOWN" (không thao tác), hướng lạ bị bỏ.
 */

import { z } from "zod";

import {
  SHORTFALL_CARD_STATUSES,
  SHORTFALL_CHOICES,
  SHORTFALL_LABELS,
  SHORTFALL_LIMITS,
} from "@/constants";
import { ORDER_STATUS_UNKNOWN } from "@/constants/statuses";

type ShortfallChoice = (typeof SHORTFALL_CHOICES)[number];
const isChoice = (value: string): value is ShortfallChoice =>
  (SHORTFALL_CHOICES as readonly string[]).includes(value);

const status = z
  .enum([...SHORTFALL_CARD_STATUSES, ORDER_STATUS_UNKNOWN])
  .catch(ORDER_STATUS_UNKNOWN);
const choice = z.enum(SHORTFALL_CHOICES).nullish().catch(null);

const lineSchema = z.object({
  orderLineId: z.string(),
  sku: z.string(),
  productName: z.string().nullish(),
  shipmentCartons: z.number().int(),
  receivedCartons: z.number().int(),
  missingCartons: z.number().int(),
  reasons: z.array(z.string()).nullish(),
});

const optionSchema = z.object({
  choice: z.string(),
  available: z.boolean(),
  targetBatchSeq: z.number().int().nullish(),
  note: z.string().nullish(),
});

export const shortfallCardSchema = z
  .object({
    cardId: z.string(),
    code: z.string().nullish(),
    orderId: z.string(),
    orderNumber: z.string(),
    shipmentId: z.string(),
    shipmentCode: z.string().nullish(),
    deliveryBatchId: z.string().nullish(),
    deliveryBatchSeq: z.number().int().nullish(),
    tripCode: z.string().nullish(),
    deliveredOn: z.string().nullish(),
    status,
    missingCartons: z.number().int(),
    thresholdPercent: z.number().nullish(),
    thresholdCartons: z.number().int().nullish(),
    aboveThreshold: z.boolean(),
    legacyContract: z.boolean().nullish(),
    lines: z.array(lineSchema).nullish(),
    options: z.array(optionSchema).nullish(),
    choice,
    choiceSource: z.string().nullish(),
    chosenAt: z.string().nullish(),
    chosenByName: z.string().nullish(),
    chooseDueOn: z.string().nullish(),
    executedAt: z.string().nullish(),
    executedByName: z.string().nullish(),
    makeUpShipmentId: z.string().nullish(),
    makeUpShipmentCode: z.string().nullish(),
    reductionId: z.string().nullish(),
    reductionReversedAt: z.string().nullish(),
    version: z.number().int().nullish(),
  })
  .transform((dto) => ({
    ...dto,
    code: dto.code ?? null,
    shipmentCode: dto.shipmentCode ?? null,
    deliveryBatchSeq: dto.deliveryBatchSeq ?? null,
    tripCode: dto.tripCode ?? null,
    deliveredOn: dto.deliveredOn ?? null,
    thresholdPercent: dto.thresholdPercent ?? null,
    thresholdCartons: dto.thresholdCartons ?? null,
    legacyContract: dto.legacyContract ?? false,
    lines: (dto.lines ?? []).map((line) => ({
      ...line,
      productName: line.productName ?? null,
      reasons: line.reasons ?? [],
    })),
    options: (dto.options ?? []).flatMap((option) => {
      const value = option.choice;
      if (!isChoice(value)) return [];
      return [
        {
          choice: value,
          available: option.available,
          targetBatchSeq: option.targetBatchSeq ?? null,
          note: option.note ?? null,
        },
      ];
    }),
    choice: dto.choice ?? null,
    choiceSource: dto.choiceSource ?? null,
    chosenAt: dto.chosenAt ?? null,
    chosenByName: dto.chosenByName ?? null,
    chooseDueOn: dto.chooseDueOn ?? null,
    executedAt: dto.executedAt ?? null,
    executedByName: dto.executedByName ?? null,
    makeUpShipmentId: dto.makeUpShipmentId ?? null,
    makeUpShipmentCode: dto.makeUpShipmentCode ?? null,
    reductionId: dto.reductionId ?? null,
    reductionReversedAt: dto.reductionReversedAt ?? null,
    version: dto.version ?? null,
  }));

export const shortfallCardListSchema = z.array(shortfallCardSchema);

export type ShortfallCard = z.output<typeof shortfallCardSchema>;
export type ShortfallCardStatus = ShortfallCard["status"];
export type { ShortfallChoice };

/** Huỷ bớt (TT-9): lý do bắt buộc. */
export const reductionReversalSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(1, SHORTFALL_LABELS.reversal.reasonRequired)
    .max(SHORTFALL_LIMITS.reversalReasonMax, SHORTFALL_LABELS.reversal.reasonTooLong),
});
export type ReductionReversalValues = z.infer<typeof reductionReversalSchema>;
