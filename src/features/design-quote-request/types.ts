import type { z } from "zod";

import type {
  createdQuoteSchema,
  projectQuoteRequestDtoSchema,
  designPreviewSchema,
  projectQuoteRequestLineSchema,
  QUOTE_REQUEST_STATUSES,
} from "./schemas";

export type CreatedQuote = z.infer<typeof createdQuoteSchema>;
export type DesignPreview = z.infer<typeof designPreviewSchema>;
export type ProjectQuoteRequest = z.infer<typeof projectQuoteRequestDtoSchema>;
export type ProjectQuoteRequestLine = z.infer<typeof projectQuoteRequestLineSchema>;
export type QuoteRequestStatus = (typeof QUOTE_REQUEST_STATUSES)[number];
