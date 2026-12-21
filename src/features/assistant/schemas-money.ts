/**
 * DTO tiền: soát giá báo giá (contract §1.4), gợi ý khớp giao dịch (§2.1), danh sách cần thu và nháp nhắc nợ (§2.2).
 * Parse một lần ở `api.ts`. Quy ước null / enum: xem `schemas.ts`.
 */
import { z } from "zod";

import {
  ASSISTANT_PRIORITIES,
  MATCH_REASONS,
  PRICE_BAND_AS_OF,
  PRICE_LINE_FLAGS,
  PRICE_REFERENCES,
  PRICE_REVIEW_FLAGS,
  REMINDER_TONES,
} from "@/constants/assistant";

import { tolerantEnum } from "./schemas";

const localDate = z.iso.date();
const instant = z.iso.datetime({ offset: true });
const money = z.number();

/*
 * §1.4 Price review (BE `PriceReviewResponse`, B2.3 / ADR-0021): each line beside the floor and the suggested price of
 * its SKU's band at its cartons — today's for a draft, frozen at sending otherwise (`bandAsOf`) — and the last price sold.
 * Never a cost. Customer prices are gone (B2.4).
 */
export const priceReviewLineDto = z.object({
  lineNo: z.number().int(),
  sku: z.string(),
  cartons: z.number().int().nullish(),
  unitsPerCarton: z.number().int().nullish(),
  quotedUnitPrice: money.nullish(),
  floorUnitPrice: money.nullish(),
  suggestedUnitPrice: money.nullish(),
  costValidUntil: localDate.nullish(),
  lastSoldUnitPrice: money.nullish(),
  lastSoldOn: localDate.nullish(),
  lastSoldOrderNumber: z.string().nullish(),
  deltaVsReference: z.number().nullish(),
  reference: tolerantEnum(PRICE_REFERENCES).optional(),
  flags: z.array(tolerantEnum(PRICE_LINE_FLAGS)),
});
export const priceReviewCreditDto = z.object({
  limit: money.nullish(),
  outstanding: money,
  overdue: money,
  available: money.nullish(),
  oldestOverdueDueDate: localDate.nullish(),
  currency: z.string(),
});
export const priceReviewDto = z.object({
  quoteId: z.string(),
  quoteNumber: z.string(),
  quoteStatus: z.string(),
  customer: z.object({ id: z.string(), name: z.string().nullish(), code: z.string().nullish() }),
  bandAsOf: tolerantEnum(PRICE_BAND_AS_OF).optional(),
  lines: z.array(priceReviewLineDto),
  credit: priceReviewCreditDto.nullish(),
  flags: z.array(tolerantEnum(PRICE_REVIEW_FLAGS)),
});

/* §2.1 Match suggestions */
export const matchSuggestionDto = z.object({
  installmentId: z.string(),
  // BE-1 thêm `customerId`; trước khi BE-1 merge trường này vắng → hộp gán mở không chọn sẵn khách
  customerId: z.string().nullish(),
  contractNumber: z.string(),
  orderNumber: z.string(),
  customerName: z.string().nullish(),
  label: z.string(),
  transferReference: z.string(),
  amountDue: money,
  dueDate: localDate.nullish(),
  score: z.number().int().min(0).max(100),
  reasons: z.array(tolerantEnum(MATCH_REASONS)),
  href: z.string().nullish(),
});
export const matchSuggestionsDto = z.object({
  transaction: z.object({
    id: z.string(),
    status: z.string(),
    amount: money,
    transactionAt: instant,
    content: z.string().nullish(),
    reviewReason: z.string().nullish(),
  }),
  suggestions: z.array(matchSuggestionDto),
  ambiguous: z.boolean(),
});

/* §2.2 Collections */
const partyDto = z.object({ id: z.string(), name: z.string().nullish() });
export const collectionItemDto = z.object({
  installmentId: z.string(),
  contractNumber: z.string(),
  orderNumber: z.string(),
  customer: partyDto,
  salesperson: partyDto.nullish(),
  label: z.string(),
  amountDue: money,
  dueDate: localDate,
  daysOverdue: z.number().int().nonnegative(),
  priority: tolerantEnum(ASSISTANT_PRIORITIES),
  why: z.array(z.string()),
  href: z.string().nullish(),
});
export const collectionsDto = z.object({
  items: z.array(collectionItemDto),
  total: z.number().int().nonnegative(),
  truncated: z.boolean(),
});
export const reminderDraftInput = z.object({ tone: z.enum(REMINDER_TONES) });
