import type { z } from "zod";

import type { quoteAddressFormSchema, quoteFormSchema, quoteLineInputSchema } from "./form-schemas";
import type {
  createdCustomerAddressDtoSchema,
  quoteDeliveryAddressDtoSchema,
} from "./quote-freight-schemas";
import type { quoteDeliveryAddressInputSchema, quoteSaveBodySchema } from "./request-schemas";
import type {
  customerPriceDtoSchema,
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
  standardPriceSuggestionSchema,
  tierDtoSchema,
  totalsDtoSchema,
} from "./schemas";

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
export type CustomerPrice = z.infer<typeof customerPriceDtoSchema>;
export type QuoteFormValues = z.input<typeof quoteFormSchema>;
export type QuoteFormOutput = z.output<typeof quoteFormSchema>;
export type QuoteLineFormValues = z.input<typeof quoteLineInputSchema>;
export type PriceCheck = z.infer<typeof priceCheckDtoSchema>;
export type PriceCheckLine = z.infer<typeof priceCheckLineDtoSchema>;
export type PriceCheckTier = z.infer<typeof priceCheckTierDtoSchema>;
export type PriceReview = z.infer<typeof priceReviewDtoSchema>;
export type StandardPriceSuggestion = z.infer<typeof standardPriceSuggestionSchema>;
export type QuoteCreditPosition = z.infer<typeof quoteCreditPositionSchema>;

/* ── Shipping fee: delivery address snapshot and surcharges (decision 02/12/2026: no budget estimate) ── */
export type QuoteDeliveryAddress = z.infer<typeof quoteDeliveryAddressDtoSchema>;
export type CreatedCustomerAddress = z.infer<typeof createdCustomerAddressDtoSchema>;
export type QuoteSaveBody = z.input<typeof quoteSaveBodySchema>;
export type QuoteDeliveryAddressInput = z.input<typeof quoteDeliveryAddressInputSchema>;
export type QuoteAddressFormValues = z.input<typeof quoteAddressFormSchema>;
export type QuoteAddressFormOutput = z.output<typeof quoteAddressFormSchema>;
