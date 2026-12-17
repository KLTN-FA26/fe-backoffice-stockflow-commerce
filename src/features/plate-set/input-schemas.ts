/**
 * Form của các thao tác bộ khuôn — kiểm như BE (`PlateSet`, `PlateSetService`) để lỗi hiện dưới ô trước khi gửi.
 * Giá trị form là chữ (ô tiền `MoneyInput` trả chuỗi chữ số); `.transform` ra body đúng kiểu BE.
 */

import { z } from "zod";

import { PLATE_SET_LABELS, PLATE_SET_LIMITS as LIMITS } from "@/constants/labels-plate-set";
import { PLATE_RETIREMENT_KINDS } from "@/constants/quote-costing";

const V = PLATE_SET_LABELS.validation;
const D = PLATE_SET_LABELS.dialog;

/** Tối đa 15 chữ số: số nguyên JS còn chính xác (BE nhận tới 19). */
const COST_DIGITS = /^\d{1,15}$/;

const requiredText = z.string().trim().min(1, V.textRequired).max(LIMITS.textMax, V.textMax);
const optionalText = z.string().trim().max(LIMITS.textMax, V.textMax);
const cost = z
  .string()
  .min(1, V.costRequired)
  .regex(COST_DIGITS, V.costMax)
  .refine((value) => Number(value) > 0, V.costPositive);

const blankToUndefined = (value: string) => (value.trim() === "" ? undefined : value.trim());

/** Gia hạn: ngày sau hôm nay và / hoặc số cái in thêm, ít nhất một; lý do bắt buộc (`ExtensionRequest`). */
export const extensionInput = (today: string) =>
  z
    .object({
      until: z.string(),
      units: z.string().regex(/^\d{0,9}$/, V.unitsMin),
      note: requiredText,
    })
    .superRefine((value, ctx) => {
      if (value.until === "" && value.units === "") {
        ctx.addIssue({ code: "custom", path: ["until"], message: D.extendNeedOne });
      }
      if (value.until !== "" && value.until <= today) {
        ctx.addIssue({ code: "custom", path: ["until"], message: V.untilFuture });
      }
      if (value.units !== "" && Number(value.units) < 1) {
        ctx.addIssue({ code: "custom", path: ["units"], message: V.unitsMin });
      }
    })
    .transform((value) => ({
      until: value.until || undefined,
      units: value.units === "" ? undefined : Number(value.units),
      note: value.note.trim(),
    }));

export const BORNE_KINDS = ["ORDER", "QUOTE"] as const;

/**
 * Làm lại: công ty chịu chỉ khi làm lại vì hết hạn, khi đó chọn đúng một đơn hoặc báo giá và ghi lý do
 * (`PlateSet.requireExpiryBorne`, `PlateSetService.remake`).
 */
export const remakeInput = z
  .object({
    cause: z.enum(["REMAKE_EXPIRED", "REMAKE_WORN", "REMAKE_WORKSHOP"], { error: V.pickCause }),
    cost,
    companyBorne: z.boolean(),
    borneKind: z.enum(BORNE_KINDS),
    borneForId: z.string(),
    note: optionalText,
  })
  .superRefine((value, ctx) => {
    if (!value.companyBorne || value.cause !== "REMAKE_EXPIRED") return;
    if (value.borneForId === "") {
      ctx.addIssue({ code: "custom", path: ["borneForId"], message: D.borneRequired });
    }
    if (value.note.trim() === "") {
      ctx.addIssue({ code: "custom", path: ["note"], message: D.borneNoteRequired });
    }
  })
  .transform((value) => {
    const borne = value.companyBorne && value.cause === "REMAKE_EXPIRED";
    return {
      cause: value.cause,
      cost: Number(value.cost),
      companyBorne: borne,
      borneForQuoteId: borne && value.borneKind === "QUOTE" ? value.borneForId : undefined,
      borneForOrderId: borne && value.borneKind === "ORDER" ? value.borneForId : undefined,
      note: blankToUndefined(value.note),
    };
  });

/** Làm đủ bộ: người trả theo lý do bộ gốc ngưng dùng (`base.fullSetCauses`). */
export const fullSetInput = z
  .object({
    cause: z.enum(["REMAKE_WORN", "REMAKE_WORKSHOP"], { error: V.pickCause }),
    cost,
    note: optionalText,
  })
  .transform((value) => ({
    cause: value.cause,
    cost: Number(value.cost),
    note: blankToUndefined(value.note),
  }));

/** Ngưng dùng: chỉ ba lý do người chọn (`PlateRetiredKind.byPerson`), lý do bắt buộc. */
export const retirementInput = z.object({
  kind: z.enum(PLATE_RETIREMENT_KINDS, { error: V.pickCause }),
  reason: requiredText,
});

/** Chuyển nơi giữ: nhà in đang dùng, khác nơi giữ hiện tại (BE refuses an inactive one). */
export const transferInput = (holderId: string | null | undefined) =>
  z
    .object({
      producerId: z.string().min(1, V.pickProducer),
      note: optionalText,
    })
    .refine((value) => value.producerId !== holderId, {
      path: ["producerId"],
      message: V.pickProducer,
    })
    .transform((value) => ({ producerId: value.producerId, note: blankToUndefined(value.note) }));

/** Sửa chi phí: khác chi phí đang có (`cost.Changed`), lý do bắt buộc. */
export const costInput = (current: number | null | undefined) =>
  z
    .object({ cost, reason: requiredText })
    .refine((value) => current == null || Number(value.cost) !== current, {
      path: ["cost"],
      message: V.costUnchanged,
    })
    .transform((value) => ({ cost: Number(value.cost), reason: value.reason.trim() }));

/** Báo trước hết hạn: 1–365 ngày (`PlateSetService.updateSetting`). */
export const settingInput = z
  .object({ expiryNoticeDays: z.string().regex(/^\d{1,3}$/, PLATE_SET_LABELS.settings.daysRange) })
  .refine(
    (value) =>
      Number(value.expiryNoticeDays) >= LIMITS.noticeDaysMin &&
      Number(value.expiryNoticeDays) <= LIMITS.noticeDaysMax,
    { path: ["expiryNoticeDays"], message: PLATE_SET_LABELS.settings.daysRange },
  )
  .transform((value) => ({ expiryNoticeDays: Number(value.expiryNoticeDays) }));
