import type { z } from "zod";

import type {
  stockMeasureSchema,
  stockSummaryLineSchema,
  stockSummaryResponseSchema,
  stockSummaryRowSchema,
} from "./schemas";

export type StockMeasure = z.infer<typeof stockMeasureSchema>;
export type StockSummaryRow = z.infer<typeof stockSummaryRowSchema>;
export type StockSummaryPage = z.infer<typeof stockSummaryResponseSchema>;
export type StockSummaryLine = z.infer<typeof stockSummaryLineSchema>;
