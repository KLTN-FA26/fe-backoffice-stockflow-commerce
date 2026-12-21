import type { z } from "zod";

import type { quoteAddressFormSchema, quoteFormSchema, quoteLineInputSchema } from "./form-schemas";
import type { quoteDeliveryAddressDtoSchema, quoteFreightDtoSchema } from "./quote-freight-schemas";
import type {
  distanceBandOptionSchema,
  distanceFeeBatchSchema,
  distanceShippingFeeSchema,
  shippingFeeDetailBatchSchema,
  shippingFeeDetailSchema,
} from "./quote-pricing-schemas";
import type { quoteDeliveryAddressInputSchema, quoteSaveBodySchema } from "./request-schemas";
import type {
  plateFeeCheckDtoSchema,
  priceApprovalBodySchema,
  priceCheckLineRequestSchema,
  priceCheckRequestSchema,
  priceCheckResponseSchema,
  priceCheckTierRequestSchema,
  priceCheckTierResponseSchema,
  priceReviewMakingDtoSchema,
  priceReviewMarginLineDtoSchema,
  priceReviewMarginPlateFeeDtoSchema,
  priceReviewMarginsDtoSchema,
  requoteBelowFloorLineSchema,
  requoteOpenedCostRequestSchema,
  requoteRequestSchema,
  requotedFromDtoSchema,
} from "./quote-costing-schemas";
import type {
  customerSkuDtoSchema,
  priceCheckDtoSchema,
  priceCheckLineDtoSchema,
  priceCheckTierDtoSchema,
  priceReviewDtoSchema,
  quoteCreditPositionSchema,
  quoteDtoSchema,
  quoteStatusCountsDtoSchema,
  quoteFeeDtoSchema,
  quoteLineDtoSchema,
  quoteRowDtoSchema,
  quoteTransitionDtoSchema,
  requoteResponseSchema,
  tierDtoSchema,
  totalsDtoSchema,
} from "./schemas";
import type {
  budgetLineSchema,
  quoteShippingBudgetInputSchema,
  quoteShippingBudgetSchema,
  quoteShippingEstimatesSchema,
  quoteShippingSnapshotSchema,
} from "./shipping-budget-schemas";
import type { quoteShippingTotalsSchema } from "./shipping-estimate-schemas";

export type Quote = z.infer<typeof quoteDtoSchema>;
export type QuoteStatusCounts = z.infer<typeof quoteStatusCountsDtoSchema>;
export type QuoteLine = z.infer<typeof quoteLineDtoSchema>;
export type QuoteFee = z.infer<typeof quoteFeeDtoSchema>;
/** Tổng như BE trả — có thể thiếu phí / thuế / tổng khi còn khoản chưa có giá. */
export type QuoteTotalsDto = z.infer<typeof totalsDtoSchema>;
/** Tổng đủ bốn số (xem trước ở FE, hoặc tổng BE đã tính xong). */
export interface QuoteTotals {
  subtotal: number;
  fees: number;
  tax: number;
  total: number;
}
export type QuoteTier = z.infer<typeof tierDtoSchema>;
export type QuoteRow = z.infer<typeof quoteRowDtoSchema>;
export type QuoteTransition = z.infer<typeof quoteTransitionDtoSchema>;
export type CustomerSku = z.output<typeof customerSkuDtoSchema>;
export type QuoteFormValues = z.input<typeof quoteFormSchema>;
export type QuoteFormOutput = z.output<typeof quoteFormSchema>;
export type QuoteLineFormValues = z.input<typeof quoteLineInputSchema>;
export type PriceCheck = z.infer<typeof priceCheckDtoSchema>;
export type PriceCheckLine = z.infer<typeof priceCheckLineDtoSchema>;
export type PriceCheckTier = z.infer<typeof priceCheckTierDtoSchema>;
export type PriceReview = z.infer<typeof priceReviewDtoSchema>;
/* ── Quote round (BE PR #680): price bands, plate fees, margins, live check, requote ── */
export type PlateFeeCheck = z.infer<typeof plateFeeCheckDtoSchema>;
export type RequotedFrom = z.infer<typeof requotedFromDtoSchema>;
export type PriceReviewMargins = z.infer<typeof priceReviewMarginsDtoSchema>;
export type PriceReviewMarginLine = z.infer<typeof priceReviewMarginLineDtoSchema>;
export type PriceReviewMarginPlateFee = z.infer<typeof priceReviewMarginPlateFeeDtoSchema>;
export type PriceReviewMaking = z.infer<typeof priceReviewMakingDtoSchema>;
export type PriceApprovalBody = z.infer<typeof priceApprovalBodySchema>;
export type PriceCheckRequest = z.infer<typeof priceCheckRequestSchema>;
export type PriceCheckLineRequest = z.infer<typeof priceCheckLineRequestSchema>;
export type PriceCheckTierRequest = z.infer<typeof priceCheckTierRequestSchema>;
export type PriceCheckResponse = z.infer<typeof priceCheckResponseSchema>;
export type PriceCheckTierResponse = z.infer<typeof priceCheckTierResponseSchema>;
export type RequoteRequest = z.infer<typeof requoteRequestSchema>;
export type RequoteResponse = z.infer<typeof requoteResponseSchema>;
export type RequoteOpenedCostRequest = z.infer<typeof requoteOpenedCostRequestSchema>;
export type RequoteBelowFloorLine = z.infer<typeof requoteBelowFloorLineSchema>;
export type QuoteCreditPosition = z.infer<typeof quoteCreditPositionSchema>;

/* ── Shipping fee by distance band × m³ (HOP-DONG-API shipping-fee-2026-12-01, owner decision 2026-12-05) ── */
export type QuoteDeliveryAddress = z.infer<typeof quoteDeliveryAddressDtoSchema>;
export type QuoteFreight = z.infer<typeof quoteFreightDtoSchema>;
export type QuoteShippingBudget = z.infer<typeof quoteShippingBudgetSchema>;
export type QuoteShippingBudgetInput = z.input<typeof quoteShippingBudgetInputSchema>;
export type BudgetLine = z.infer<typeof budgetLineSchema>;
export type QuoteShippingSnapshot = z.infer<typeof quoteShippingSnapshotSchema>;
export type QuoteShippingEstimates = z.infer<typeof quoteShippingEstimatesSchema>;
export type QuoteShippingTotals = z.infer<typeof quoteShippingTotalsSchema>;
export type QuoteSaveBody = z.input<typeof quoteSaveBodySchema>;
export type QuoteDeliveryAddressInput = z.input<typeof quoteDeliveryAddressInputSchema>;
export type QuoteAddressFormValues = z.input<typeof quoteAddressFormSchema>;
export type QuoteAddressFormOutput = z.output<typeof quoteAddressFormSchema>;
export type DistanceShippingFee = z.infer<typeof distanceShippingFeeSchema>;
export type DistanceFeeBatch = z.infer<typeof distanceFeeBatchSchema>;
export type ShippingFeeDetailBatch = z.infer<typeof shippingFeeDetailBatchSchema>;
export type DistanceBandOption = z.infer<typeof distanceBandOptionSchema>;
export type ShippingFeeDetail = z.infer<typeof shippingFeeDetailSchema>;
