import type { z } from "zod";

import type {
  TAX_RATE_PERIOD_STATES,
  taxClassRateSchema,
  taxRatePeriodInputSchema,
  taxRatePeriodSchema,
  taxRatesViewSchema,
} from "./schemas";

export type TaxRatePeriodState = (typeof TAX_RATE_PERIOD_STATES)[number];
export type TaxClassRate = z.infer<typeof taxClassRateSchema>;
export type TaxRatePeriod = z.infer<typeof taxRatePeriodSchema>;
export type TaxRatesView = z.infer<typeof taxRatesViewSchema>;
export type TaxRatePeriodInput = z.infer<typeof taxRatePeriodInputSchema>;
