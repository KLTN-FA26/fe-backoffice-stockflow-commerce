import { z } from "zod";

import {
  QUOTE_API_STATUSES,
  QUOTE_FEE_KINDS,
  QUOTE_PRICE_REVIEW_OUTCOMES,
  QUOTE_PRICE_SOURCES,
} from "@/constants";

import { linePrintField } from "@/lib/domain/line-print";
import { omittedOrNull } from "@/lib/validation/primitives";

import { quoteLineFreightFields, tolerantEnum } from "./quote-freight-schemas";
import { quoteFeeSurchargeFields, quoteLineSurchargeFields } from "./quote-pricing-schemas";

/* ── DTO ─────────────────────────────────────────────────────────────── */

/** Bậc giá: từ `minQuantity` thùng trở lên, `unitPrice` VND một cái. */
export const tierDtoSchema = z.object({ minQuantity: z.number().int(), unitPrice: z.number() });

/**
 * BE `TotalsBuilder`: thiếu phần nào (dòng chưa giá, phí chưa nhập tiền) thì phần đó và `total` là null nên bị bỏ
 * khỏi JSON (`non_null`) — vd dòng chưa giá cho `{"fees":0}` hoặc `{}`. Đọc lỏng, màn hình chỉ coi là "đủ" khi có cả bốn.
 */
export const totalsDtoSchema = z.object({
  subtotal: omittedOrNull(z.number()),
  fees: omittedOrNull(z.number()),
  tax: omittedOrNull(z.number()),
  total: omittedOrNull(z.number()),
});

export const quoteLineDtoSchema = z.object({
  id: z.string(),
  lineNo: z.number().int(),
  /** `CARTON` (báo giá theo thùng) hoặc `UNIT` (báo giá cũ trước rescope). */
  measure: z.string(),
  sku: z.string(),
  /** R5-3 (optional until the BE ships it): the line's design name, a short-lived preview URL. */
  designName: omittedOrNull(z.string()),
  previewUrl: omittedOrNull(z.string()),
  /** BE-14: `PURCHASABLE`, `PRODUCT_NOT_PUBLISHED`… (docs 01 BR-04, chốt lại 2026-12-04); null on old lines (null alone never counts as discontinued). */
  purchasability: omittedOrNull(z.string()),
  cartons: omittedOrNull(z.number().int()),
  unitsPerCarton: omittedOrNull(z.number().int()),
  units: z.number().int(),
  designSnapshotId: omittedOrNull(z.string()),
  printSpec: omittedOrNull(z.string()),
  /** FE-02 §B9: thông tin in của bản duyệt — chỉ để đọc, không vào giá; null khi không có. */
  print: linePrintField,
  priced: z.boolean(),
  moq: omittedOrNull(z.number().int()),
  tiers: z.array(tierDtoSchema).default([]),
  /**
   * F3 (owner 03/12/2026, option B; BE-API flow-audit-2026-12-03): the price of one carton — `proposedUnitPrice ×
   * unitsPerCarton` (the unit price at the line's cartons). Null when unpriced or on a legacy (per-unit) line.
   */
  cartonPrice: omittedOrNull(z.number()),
  /** `acceptedUnitPrice × unitsPerCarton`, null until accepted. */
  acceptedCartonPrice: omittedOrNull(z.number()),
  proposedUnitPrice: omittedOrNull(z.number()),
  proposedLineTotal: omittedOrNull(z.number()),
  acceptedCartons: omittedOrNull(z.number().int()),
  acceptedUnits: omittedOrNull(z.number().int()),
  acceptedUnitPrice: omittedOrNull(z.number()),
  acceptedLineTotal: omittedOrNull(z.number()),
  taxClass: omittedOrNull(z.string()),
  taxRate: omittedOrNull(z.number()),
  proposedTax: omittedOrNull(z.number()),
  acceptedTax: omittedOrNull(z.number()),
  ...quoteLineFreightFields,
  ...quoteLineSurchargeFields,
});

export const quoteFeeDtoSchema = z.object({
  id: z.string(),
  /** Tolerant: a fee kind the screen does not know yet reads "UNKNOWN" instead of breaking the page. */
  kind: tolerantEnum(QUOTE_FEE_KINDS),
  sku: omittedOrNull(z.string()),
  /** `null` = phí khuôn hệ thống tự thêm, Sale chưa nhập tiền (bắt buộc trước khi gửi, 14 BR-17). */
  amount: omittedOrNull(z.number()),
  taxClass: omittedOrNull(z.string()),
  taxRate: omittedOrNull(z.number()),
  tax: omittedOrNull(z.number()),
  ...quoteFeeSurchargeFields,
});

export const quoteTransitionDtoSchema = z.object({
  revision: z.number().int(),
  fromStatus: omittedOrNull(z.enum(QUOTE_API_STATUSES)),
  toStatus: z.enum(QUOTE_API_STATUSES),
  reason: omittedOrNull(z.string()),
  changedAt: z.string(),
  changedBy: omittedOrNull(z.string()),
  /** R5-8 (optional): who made the change, as a name — staff name, or the customer's. */
  changedByName: omittedOrNull(z.string()),
});

/**
 * 14 BR-10 (sửa ngày 2026-11-26) — một bậc giá so với giá tham chiếu (BE `QuoteResponse.PriceCheckTier`): giá riêng của
 * khách, không có thì giá chuẩn của quy cách; `source` / `referencePrice` / `discountPercent` null khi không có tham chiếu.
 * `discountPercent` dương = thấp hơn giá tham chiếu (âm = cao hơn, không bao giờ cần duyệt).
 */
export const priceCheckTierDtoSchema = z.object({
  minQuantity: z.number().int(),
  unitPrice: z.number(),
  referencePrice: omittedOrNull(z.number()),
  source: omittedOrNull(z.enum(QUOTE_PRICE_SOURCES)),
  discountPercent: omittedOrNull(z.number()),
  needsApproval: z.boolean(),
});

/** Một dòng báo giá đã đo giá (BE `PriceCheckLine`). */
export const priceCheckLineDtoSchema = z.object({
  lineNo: z.number().int(),
  sku: z.string(),
  cartons: z.number().int(),
  needsApproval: z.boolean(),
  tiers: z.array(priceCheckTierDtoSchema).default([]),
});

/** Kiểm tra giá của bản nháp lúc này (BE `PriceCheck`) — chỉ có khi DRAFT: gửi bây giờ thì có phải chờ duyệt không. */
export const priceCheckDtoSchema = z.object({
  thresholdPercent: z.number(),
  needsApproval: z.boolean(),
  lines: z.array(priceCheckLineDtoSchema).default([]),
});

/**
 * Lần gửi duyệt giá gần nhất (BE `PriceReview`), với số liệu lúc gửi. `reason`: lý do từ chối, ghi chú khi duyệt, hoặc lý
 * do huỷ khi báo giá bị huỷ lúc đang chờ.
 */
export const priceReviewDtoSchema = z.object({
  id: z.string(),
  revision: z.number().int(),
  outcome: z.enum(QUOTE_PRICE_REVIEW_OUTCOMES),
  thresholdPercent: z.number(),
  submittedAt: z.string(),
  submittedBy: omittedOrNull(z.string()),
  submittedByName: omittedOrNull(z.string()),
  decidedAt: omittedOrNull(z.string()),
  decidedBy: omittedOrNull(z.string()),
  decidedByName: omittedOrNull(z.string()),
  reason: omittedOrNull(z.string()),
  lines: z.array(priceCheckLineDtoSchema).default([]),
});
