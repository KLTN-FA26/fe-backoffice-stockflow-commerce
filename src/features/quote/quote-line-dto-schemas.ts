import { z } from "zod";

import { QUOTE_API_STATUSES, QUOTE_FEE_KINDS } from "@/constants";

import { linePrintField } from "@/lib/domain/line-print";
import { omittedOrNull, tolerantEnum } from "@/lib/validation/primitives";

import { quoteLineBatchFields } from "./quote-delivery-schemas";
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
  /** The SKU's product and variant names (BE `QuoteResponse.Line`). */
  productName: omittedOrNull(z.string()),
  variantName: omittedOrNull(z.string()),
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
  /**
   * The pricing request line this line was drawn from (HOP-DONG-API 2026-12-18 §6.8 price check keys a line by it). Not
   * in the contract's response yet: read when present, else the price check sends the quote line's own id.
   */
  pricingRequestLineId: omittedOrNull(z.string()),
  ...quoteLineBatchFields,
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

/** The quote round's price check / review shapes live in `quote-costing-schemas.ts` (BE PR #680). */
export {
  plateFeeCheckDtoSchema,
  priceCheckDtoSchema,
  priceCheckLineDtoSchema,
  priceCheckTierDtoSchema,
  priceReviewDtoSchema,
  requotedFromDtoSchema,
} from "./quote-costing-schemas";
