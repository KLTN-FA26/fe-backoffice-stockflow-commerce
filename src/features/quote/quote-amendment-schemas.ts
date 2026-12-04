/**
 * Gộp vào báo giá và báo giá bổ sung (flow audit 2026-12-03 §4, §6; BE `QuoteResponse.pendingMergeAsks`,
 * `QuoteResponse.supplement` = `Quotes.SupplementView`). Jackson `non_null` → trường null bị bỏ; BE cũ chưa có thì
 * "không có yêu cầu gộp, không phải báo giá bổ sung". Giá trị lạ (vai trò, kiểu báo giá) đọc lỏng thay vì vỡ trang.
 */

import { z } from "zod";

import {
  QUOTE_KINDS,
  QUOTE_MERGE_ON_EXISTING,
  SUPPLEMENT_LINE_ROLES,
} from "@/constants/quote-amendments";

import { omittedOrNull } from "@/lib/validation/primitives";

const looseEnum = <T extends readonly [string, ...string[]]>(
  values: T,
  fallback: T[number] | null,
) =>
  z
    .string()
    .nullish()
    .transform((value) =>
      (values as readonly string[]).includes(value ?? "") ? (value as T[number]) : fallback,
    );

export const pendingMergeLineSchema = z.object({
  designId: omittedOrNull(z.string()),
  designName: omittedOrNull(z.string()),
  customerSku: omittedOrNull(z.string()),
  cartons: z.number().int(),
  /** Đè (REPLACE) hay cộng (ADD) vào dòng cùng SKU đã có; null = SKU mới trên báo giá. */
  onExisting: looseEnum(QUOTE_MERGE_ON_EXISTING, null),
  cartonsOnQuoteNow: omittedOrNull(z.number().int()),
});

export const pendingMergeAskSchema = z.object({
  requestId: z.string(),
  requestedAt: omittedOrNull(z.string()),
  deliveryAddressId: omittedOrNull(z.string()),
  deliveryAddressLabel: omittedOrNull(z.string()),
  desiredDeliveryDate: omittedOrNull(z.string()),
  /** Kế hoạch 2 §C: các ngày khách muốn giao; vắng khi khách không chọn. */
  desiredDeliveryDates: z
    .array(z.string())
    .nullish()
    .transform((dates) => dates ?? []),
  lines: z.array(pendingMergeLineSchema).default([]),
});

export const baseQuotePendingMergeAskSchema = pendingMergeAskSchema.extend({
  baseQuoteId: z.string(),
  baseQuoteNumber: z.string(),
  baseQuoteVersion: z.number().int(),
});

export const supplementLineSchema = z.object({
  /** Id dòng báo giá. */
  lineId: z.string(),
  sku: z.string(),
  role: looseEnum(SUPPLEMENT_LINE_ROLES, "KEEP"),
  /** Dòng đơn mà dòng này tiếp nối (KEEP / CHANGE); null với dòng thêm. */
  orderLineId: omittedOrNull(z.string()),
  cartonsBefore: omittedOrNull(z.number().int()),
  unitPriceBefore: omittedOrNull(z.number()),
});

export const supplementRemovalSchema = z.object({
  orderLineId: z.string(),
  sku: z.string(),
  cartonsBefore: z.number().int(),
  unitPriceBefore: omittedOrNull(z.number()),
  plateFeeRemoved: z.boolean().default(false),
});

export const quoteAmendmentSchema = z.object({
  supplementQuoteId: z.string(),
  quoteNumber: z.string(),
  contractRevision: omittedOrNull(z.number().int()),
  totalBefore: omittedOrNull(z.number()),
  totalAfter: omittedOrNull(z.number()),
  appliedAt: omittedOrNull(z.string()),
});

export const supplementViewSchema = z.object({
  kind: looseEnum(QUOTE_KINDS, "STANDARD"),
  baseQuoteId: omittedOrNull(z.string()),
  amendsOrderId: omittedOrNull(z.string()),
  amendsOrderNumber: omittedOrNull(z.string()),
  baseQuoteNumber: omittedOrNull(z.string()),
  supplementNo: omittedOrNull(z.number().int()),
  lines: z.array(supplementLineSchema).default([]),
  removals: z.array(supplementRemovalSchema).default([]),
  orderTotalBefore: omittedOrNull(z.number()),
  shippingFeeBefore: omittedOrNull(z.number()),
  /** Trên báo giá gốc: các báo giá bổ sung đã áp vào đơn. */
  amendments: z.array(quoteAmendmentSchema).default([]),
});

/** Phần gộp và bổ sung của `QuoteResponse`. */
export const quoteAmendmentFields = {
  pendingMergeAsks: z.array(pendingMergeAskSchema).default([]),
  baseQuotePendingMergeAsks: z.array(baseQuotePendingMergeAskSchema).default([]),
  supplement: omittedOrNull(supplementViewSchema),
  /**
   * Owner decision 2026-12-04 (Q7; BE `QuoteResponse.pendingMergeAskCount`): customer merge asks that stop this quote being
   * sent or its prices approved (409 `QUOTE_MERGE_ASK_PENDING`) — its own, plus, on a supplement, its base quote's.
   */
  pendingMergeAskCount: z.number().int().default(0),
};

export type PendingMergeAsk = z.infer<typeof pendingMergeAskSchema>;
export type PendingMergeLine = z.infer<typeof pendingMergeLineSchema>;
export type SupplementView = z.infer<typeof supplementViewSchema>;
export type SupplementLine = z.infer<typeof supplementLineSchema>;
export type SupplementRemoval = z.infer<typeof supplementRemovalSchema>;
export type QuoteAmendment = z.infer<typeof quoteAmendmentSchema>;
