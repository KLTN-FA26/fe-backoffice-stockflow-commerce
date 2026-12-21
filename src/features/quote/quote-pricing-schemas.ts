/**
 * The carton surcharge ("Phụ phí", pricing plan 2026-12-03 §4) on a quote line, and the CARTON_SURCHARGE fee the BE
 * derives from it. Read tolerantly like every response (`omittedOrNull`).
 */

import { z } from "zod";

import { omittedOrNull } from "@/lib/validation/primitives";

/** The line fields (`QuoteResponse.Line`). */
export const quoteLineSurchargeFields = {
  cartonSurchargePerCarton: omittedOrNull(z.number()),
  cartonSurchargeReason: omittedOrNull(z.string()),
};

/** The fee fields (`QuoteResponse.Fee`): CARTON_SURCHARGE carries its reason, rate and cartons. */
export const quoteFeeSurchargeFields = {
  reason: omittedOrNull(z.string()),
  cartonSurchargePerCarton: omittedOrNull(z.number()),
  cartons: omittedOrNull(z.number().int()),
};
