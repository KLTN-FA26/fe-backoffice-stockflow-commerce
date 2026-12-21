import type { z } from "zod";

import type {
  marginFiguresSchema,
  marginLineSchema,
  marginRowSchema,
  marginRowsReportSchema,
  marginSummarySchema,
  marginTierSchema,
} from "./schemas";

export type MarginFigures = z.infer<typeof marginFiguresSchema>;
export type MarginTier = z.infer<typeof marginTierSchema>;
export type MarginLine = z.infer<typeof marginLineSchema>;
export type MarginRow = z.infer<typeof marginRowSchema>;
export type MarginRowsPage = z.infer<typeof marginRowsReportSchema>;
export type MarginSummary = z.infer<typeof marginSummarySchema>;
