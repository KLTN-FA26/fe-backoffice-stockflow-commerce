/**
 * Yêu cầu duyệt giá xe vượt ngân sách chuyến (QUYET-DINH VC-12) — DTO BE `FreightOverrunReviewResponse` (HOP-DONG-API §3.4
 * F5–F10). Hai feature đọc cùng một hình dạng: hàng chờ duyệt (`freight-overrun`) và hộp đặt xe (`shipping`, trong
 * `FreightBudgetResponse`); feature không import chéo nhau nên schema nằm ở đây, mỗi feature re-export.
 *
 * Schema phản hồi không `.strict()` (BE thêm trường là "additive", §3); trường null BE bỏ khỏi JSON → `omittedOrNull`.
 * Mã lạ → `UNKNOWN` (không mở thao tác nào).
 */

import { z } from "zod";

import { FREIGHT_BUDGET_STATUSES, FREIGHT_PRICE_SOURCES } from "@/constants/freight";
import {
  FREIGHT_CHECKS,
  FREIGHT_OVERRUN_REVIEW_STATUSES,
  LOAD_STATUSES,
} from "@/constants/statuses";

import { omittedOrNull } from "@/lib/validation/primitives";

function tolerant<const T extends readonly [string, ...string[]]>(values: T) {
  return z.enum([...values, "UNKNOWN"]).catch("UNKNOWN");
}

export const freightOverrunStatusSchema = tolerant(FREIGHT_OVERRUN_REVIEW_STATUSES);
/** §1.9: FULL | PARTIAL | NONE. */
export const freightBudgetStatusSchema = tolerant(FREIGHT_BUDGET_STATUSES);
/** VC-11: CARRIER_ESTIMATE | DISPATCHER | UNAVAILABLE (review fix 2026-12-01: an unchecked trip the carrier did not price). */
export const freightPriceSourceSchema = tolerant(FREIGHT_PRICE_SOURCES);
/** §1.9 review fix 2026-12-01: CHECKED (FULL) | SKIPPED_NO_BUDGET (NONE) | SKIPPED_INCOMPLETE_BUDGET (PARTIAL). */
export const freightCheckSchema = tolerant(FREIGHT_CHECKS);

export const freightOverrunOrderSchema = z.object({
  orderId: z.string(),
  orderNumber: omittedOrNull(z.string()),
  customerName: omittedOrNull(z.string()),
});

export const freightOverrunReviewSchema = z.object({
  id: z.string(),
  status: freightOverrunStatusSchema,
  loadId: z.string(),
  loadCode: z.string(),
  loadStatus: omittedOrNull(tolerant(LOAD_STATUSES)),
  warehouseId: z.string(),
  warehouseName: omittedOrNull(z.string()),
  carrierId: z.string(),
  carrierName: omittedOrNull(z.string()),
  vehicleTypeCode: omittedOrNull(z.string()),
  vehicleTypeName: omittedOrNull(z.string()),
  /** P — giá CHƯA VAT (§1.10). */
  priceExclVat: z.number(),
  priceSource: freightPriceSourceSchema,
  serviceCode: omittedOrNull(z.string()),
  pickupAt: omittedOrNull(z.string()),
  /** B_L — ngân sách của hàng trên xe, chia theo thể tích (VC-11). */
  freightBudget: z.number(),
  budgetStatus: freightBudgetStatusSchema,
  thresholdPercent: z.number(),
  /** Null khi ngân sách bằng 0. */
  overrunPercent: omittedOrNull(z.number()),
  /** Chỉ để hiển thị: từ mức này cần duyệt. */
  approvalLimit: omittedOrNull(z.number()),
  orders: z.array(freightOverrunOrderSchema).catch([]),
  requestNote: z.string(),
  requestedAt: z.string(),
  requestedBy: z.string(),
  requestedByName: omittedOrNull(z.string()),
  decidedAt: omittedOrNull(z.string()),
  decidedBy: omittedOrNull(z.string()),
  decidedByName: omittedOrNull(z.string()),
  decisionNote: omittedOrNull(z.string()),
  /** APPROVED và ngân sách chuyến vẫn bằng ngân sách lúc duyệt (§1.10 "an approval covers a booking"). */
  usable: z.boolean(),
  version: z.number().int(),
});

export type FreightOverrunReview = z.infer<typeof freightOverrunReviewSchema>;
export type FreightOverrunReviewReadStatus = FreightOverrunReview["status"];
export type FreightBudgetReadStatus = z.infer<typeof freightBudgetStatusSchema>;
export type FreightPriceReadSource = z.infer<typeof freightPriceSourceSchema>;
export type FreightCheckRead = z.infer<typeof freightCheckSchema>;
