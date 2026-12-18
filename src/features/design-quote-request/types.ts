import type { z } from "zod";

import type {
  projectQuoteRequestDtoSchema,
  designPreviewSchema,
  projectQuoteRequestLineSchema,
  QUOTE_REQUEST_STATUSES,
} from "./schemas";

export type DesignPreview = z.infer<typeof designPreviewSchema>;
export type ProjectQuoteRequest = z.infer<typeof projectQuoteRequestDtoSchema>;
export type ProjectQuoteRequestLine = z.infer<typeof projectQuoteRequestLineSchema>;
export type QuoteRequestStatus = (typeof QUOTE_REQUEST_STATUSES)[number];
