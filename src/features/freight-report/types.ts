import type { z } from "zod";
import type {
  freightPnlFilterInputSchema,
  freightPnlResponseSchema,
  freightPnlRowSchema,
  freightPnlTotalsSchema,
} from "./schemas";

export type FreightPnlRow = z.infer<typeof freightPnlRowSchema>;
export type FreightPnlTotals = z.infer<typeof freightPnlTotalsSchema>;
export type FreightPnlPage = z.infer<typeof freightPnlResponseSchema>;
export type FreightPnlFilter = z.output<typeof freightPnlFilterInputSchema>;
