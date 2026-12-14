/**
 * Thẻ "Giao thiếu N thùng" — DTO `ShortfallCardResponse` (hợp đồng API P7 §C, P8 §L1; docs 17 §4.16, §5.8) + input "Chọn
 * hướng xử lý" của Sale (GT-43: `POST …/shortfall-cards/{cardId}/execution` `{ version, choice, targetBatchId? }`).
 *
 * Field vắng (Jackson non_null) → null; enum lạ đọc dễ dãi: trạng thái lạ → "UNKNOWN" (không thao tác), hướng lạ bị bỏ.
 */

import { z } from "zod";

import { SHORTFALL_CARD_STATUSES, SHORTFALL_CHOICES, SHORTFALL_LABELS } from "@/constants";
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
  /** P8 §L1: đợt đi kèm của MAKE_UP_WITH_NEXT_BATCH — gửi lại nguyên giá trị này làm `targetBatchId`. */
  targetBatchId: z.string().nullish(),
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
    /** Chỉ còn trên bớt đã huỷ trước 14/12/2026 (GT-43: bớt là cuối cùng). */
    reductionReversedAt: z.string().nullish(),
    version: z.number().int().nullish(),
    /**
     * P7c (BE `ShortfallCardResponse`): đợt mà giao bù đi cùng (MAKE_UP_WITH_NEXT_BATCH — đợt đã chọn, hoặc đợt kế tiếp còn
     * chưa xuất kho khi đợt đã chọn vừa xuất); lúc kho xuất kho giao bù (null khi còn chờ hàng / chờ đợt); chọn "kèm đợt
     * sau" nhưng không còn đợt nào chưa xuất kho → thực hiện thành giao bù riêng (chủ dự án 12/12/2026).
     */
    makeUpTravelsWithBatchSeq: z.number().int().nullish(),
    makeUpReleasedAt: z.string().nullish(),
    makeUpSwitchedToSeparate: z.boolean().nullish(),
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
          targetBatchId: option.targetBatchId ?? null,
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
    makeUpTravelsWithBatchSeq: dto.makeUpTravelsWithBatchSeq ?? null,
    makeUpReleasedAt: dto.makeUpReleasedAt ?? null,
    makeUpSwitchedToSeparate: dto.makeUpSwitchedToSeparate ?? false,
  }));

export const shortfallCardListSchema = z.array(shortfallCardSchema);

export type ShortfallCard = z.output<typeof shortfallCardSchema>;
export type ShortfallCardStatus = ShortfallCard["status"];
export type { ShortfallChoice };

type ShortfallOption = ShortfallCard["options"][number];

/**
 * GT-43 (hợp đồng API P8 §L1): trên thẻ `SENT` Sale chọn đúng một hướng `available` của `options[]` — lệnh chọn cũng là
 * lệnh thực hiện, không đổi lại được. UI-only — Backend phải re-check (400 VALIDATION_FAILED `choice`, 409
 * SHORTFALL_CARD_NOT_ACTIONABLE).
 */
export function buildShortfallChoiceSchema(options: readonly ShortfallOption[]) {
  const E = SHORTFALL_LABELS.execute;
  return z
    .object({ choice: z.enum(SHORTFALL_CHOICES, { error: E.choiceRequired }) })
    .superRefine((value, ctx) => {
      const option = options.find((entry) => entry.choice === value.choice);
      if (!option || !option.available)
        ctx.addIssue({ code: "custom", path: ["choice"], message: E.choiceUnavailable });
    });
}
export type ShortfallChoiceValues = z.infer<ReturnType<typeof buildShortfallChoiceSchema>>;
