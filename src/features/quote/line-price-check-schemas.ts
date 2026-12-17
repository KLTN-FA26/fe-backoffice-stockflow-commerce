/**
 * The live price check of a draft's lines (`POST /quotes/price-check`, `sales-quotes:READ`). The shapes are the BE
 * records `PriceCheckRequests` / `PriceCheckResponses`, defined once in `quote-costing-schemas.ts`.
 */
export {
  priceCheckRequestSchema as linePriceCheckInput,
  priceCheckResponseSchema as priceCheckDto,
} from "./quote-costing-schemas";
export type {
  PriceCheckRequest as LinePriceCheckInput,
  PriceCheckTierResponse as PriceCheckLine,
} from "./types";
