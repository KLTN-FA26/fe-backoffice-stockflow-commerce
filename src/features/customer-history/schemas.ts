/**
 * The customer history card (B3.2; THIET-KE k.5; BR-Q27), field for field from BE `CustomerHistoryResponses`. One answer
 * per audience: `customerHistoryDtoSchema` is Sales' and has no cost or margin at all; `customerHistoryMarginsDtoSchema`
 * is read only with `sales-customer-history-margins:READ` (Sales Manager, Accountant, Admin; V20270420002410).
 * Money is VND (BigDecimal as a JSON number); `Instant` / `LocalDate` are ISO strings.
 */

import { z } from "zod";

import { omittedOrNull } from "@/lib/validation/primitives";

/** BE `LastSoldSku`: the price of one piece the SKU was last sold at; the three facts null when it never was. */
export const lastSoldSkuDtoSchema = z.object({
  sku: z.string(),
  lastSoldUnitPrice: omittedOrNull(z.number()),
  lastSoldOn: omittedOrNull(z.string()),
  lastOrderNumber: omittedOrNull(z.string()),
});

/** BE `Summary` (`GET /orders/customer-history/{customerId}`). */
export const customerHistoryDtoSchema = z.object({
  customerId: z.string(),
  /** Orders sold: contract signed, neither it nor the order cancelled. */
  completedOrders: z.number().int(),
  /** Net amount (before VAT) of contracts signed in the last 12 months. */
  revenue12m: z.number(),
  firstOrderAt: omittedOrNull(z.string()),
  latestOrderAt: omittedOrNull(z.string()),
  overdueAmount: z.number(),
  hasOverdue: z.boolean(),
  failedDeliveries: z.number().int(),
  returns: z.number().int(),
  /** The SKUs asked, or (none asked) the 50 sold most recently, in the BE's order. */
  skus: z.array(lastSoldSkuDtoSchema).default([]),
});

/** BE `Sale`: `costAtTheTime` null for a quote sent before the band was kept; `marginOnPrice` percent, 2 decimals. */
export const saleDtoSchema = z.object({
  orderNumber: z.string(),
  soldOn: z.string(),
  unitPrice: z.number(),
  costAtTheTime: omittedOrNull(z.number()),
  marginOnPrice: omittedOrNull(z.number()),
});

/** BE `SkuSales`: at most 20 sales of the SKU, newest first. */
export const skuSalesDtoSchema = z.object({
  sku: z.string(),
  sales: z.array(saleDtoSchema).default([]),
});

/** BE `Margins` (`GET /orders/customer-history/{customerId}/margins`). */
export const customerHistoryMarginsDtoSchema = z.object({
  customerId: z.string(),
  skus: z.array(skuSalesDtoSchema).default([]),
});
