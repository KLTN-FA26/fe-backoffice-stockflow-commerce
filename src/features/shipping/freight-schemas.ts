/**
 * Shipping — ngân sách của chuyến và yêu cầu duyệt vượt ngân sách (QUYET-DINH VC-11, VC-12; HOP-DONG-API §3.4 F3, F5).
 * DTO phản hồi không `.strict()` (BE thêm trường là "additive"); Input gửi đi `.strict()`, khớp đúng `BookingRequest` /
 * yêu cầu F5 của BE. Backend phải re-check mọi rule dưới đây.
 */

import { z } from "zod";

import { FREIGHT_FIELD_MESSAGES as MSG } from "@/constants/labels-freight";
import { FREIGHT_NOTE_MAX, FREIGHT_PRICE_MAX_DIGITS } from "@/constants/numbers";

import {
  freightBudgetStatusSchema,
  freightCheckSchema,
  freightOverrunReviewSchema,
  freightPriceSourceSchema,
} from "@/lib/domain/freight";
import { beUuid, omittedOrNull } from "@/lib/validation/primitives";

export { freightOverrunReviewSchema };

/** Một đơn có hàng trên xe: số thùng và phần ngân sách của chúng (§1.9). */
export const freightBudgetOrderSchema = z.object({
  orderId: z.string(),
  orderNumber: omittedOrNull(z.string()),
  customerName: omittedOrNull(z.string()),
  cartons: z.number().int(),
  budget: omittedOrNull(z.number()),
});

/**
 * BE `FreightBudgetResponse` (F3, cũng là `freight` của F2): ngân sách chuyến B_L = phần ngân sách của hàng trên xe theo
 * thể tích (VC-11), tình trạng FULL / PARTIAL / NONE, ngưỡng đang dùng, yêu cầu duyệt đang chờ, các lần duyệt còn dùng được
 * (cùng ngân sách) và lần từ chối gần nhất. `freightCheck` (review fix 2026-12-01): giá có được so với ngân sách không — chỉ
 * chuyến FULL; vắng ở BE cũ → suy từ `budgetStatus` (`freightCheckOf`).
 */
export const freightBudgetSchema = z.object({
  loadId: z.string(),
  loadCode: z.string(),
  freightBudget: omittedOrNull(z.number()),
  budgetStatus: freightBudgetStatusSchema,
  thresholdPercent: z.number(),
  approvalLimit: omittedOrNull(z.number()),
  cartons: z.number().int(),
  cartonsWithoutBudget: z.number().int(),
  orders: z.array(freightBudgetOrderSchema).catch([]),
  pendingReview: omittedOrNull(freightOverrunReviewSchema),
  approvedReviews: z
    .array(freightOverrunReviewSchema)
    .nullish()
    .transform((rows) => rows ?? []),
  lastRejected: omittedOrNull(freightOverrunReviewSchema),
  freightCheck: omittedOrNull(freightCheckSchema),
});

/**
 * F4 — `LoadResponse` thêm giá đặt xe (VC-11): giá chưa VAT, VAT của hãng (chỉ giá ước tính của hãng API), nguồn giá, lúc
 * ghi, ngân sách chuyến + tình trạng, ngưỡng dùng lúc kiểm và lần duyệt đã cho phép. Chuyến đặt trước khi áp dụng: vắng hết.
 * Review fix 2026-12-01: nguồn `UNAVAILABLE` (giá null — hãng không báo giá, chuyến không được kiểm) và `freightCheck` (vắng
 * khi chưa đặt).
 */
export const freightLoadFields = {
  bookedPrice: z.number().nullish(),
  bookedPriceVat: z.number().nullish(),
  bookedPriceSource: freightPriceSourceSchema.nullish(),
  bookedPriceAt: z.string().nullish(),
  freightBudget: z.number().nullish(),
  freightBudgetStatus: freightBudgetStatusSchema.nullish(),
  overrunThresholdPercent: z.number().nullish(),
  overrunReviewId: z.string().nullish(),
  freightCheck: freightCheckSchema.nullish(),
};

/** Giá VND nguyên, ≥ 0, tối đa 13 chữ số — BE `@DecimalMin("0") @Digits(integer = 13, fraction = 0)` (F1, F5). */
export const agreedPriceSchema = z
  .number()
  .int()
  .nonnegative()
  .refine((value) => String(value).length <= FREIGHT_PRICE_MAX_DIGITS, MSG.agreedPriceTooLarge);

/**
 * Yêu cầu duyệt vượt ngân sách (F5): `requestId` giữ nguyên khi gửi lại (BE trả cùng yêu cầu), hãng, giá đã thoả thuận
 * (chỉ hãng không có API — hãng API thì BE tự lấy giá như lúc đặt, §1.10), giờ hẹn + thứ tự điểm giao (hãng API) và lời xin
 * duyệt bắt buộc 1..500 ký tự (VC-12).
 */
export const freightOverrunRequestInputSchema = z
  .object({
    requestId: beUuid,
    carrierId: z.string().min(1),
    agreedPrice: agreedPriceSchema.optional(),
    pickupAt: z.string().optional(),
    stopShipmentIds: z.array(z.string()).optional(),
    // VC-12: người duyệt đọc lý do xin; BE `note: 1..500 (required)`
    note: z.string().trim().min(1, MSG.noteRequired).max(FREIGHT_NOTE_MAX, MSG.noteTooLong),
  })
  .strict();

/** Ô duy nhất người dùng gõ trong hộp gửi duyệt; phần còn lại lấy từ hộp đặt xe. */
export const freightOverrunNoteFormSchema = freightOverrunRequestInputSchema.pick({ note: true });

export type FreightBudget = z.infer<typeof freightBudgetSchema>;
export type FreightBudgetOrder = z.infer<typeof freightBudgetOrderSchema>;
export type FreightOverrunRequestBody = z.output<typeof freightOverrunRequestInputSchema>;
export type FreightOverrunNoteValues = z.input<typeof freightOverrunNoteFormSchema>;
