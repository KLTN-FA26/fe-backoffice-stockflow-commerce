/**
 * Quote pricing — the read the quote form makes for the pricing plan 2026-12-03 (§3), parsed leniently (only the fields
 * the form uses; the settings screens own the strict shapes):
 * - `GET /pricing-settings/plate-fees/lookup?sku=&colours=` (`sales-pricing-settings:READ`): the plate fee's default
 *   amount and VAT rate for a SKU, prefilled into an empty plate fee (Sales may change both).
 * The distance bands Sales may pick by hand come with the budget run itself (`distanceShippingFee.bands`, BO note
 * 2026-12-03) — no second request, no settings permission.
 */

import { z } from "zod";

import { PRICING_API } from "@/constants/pricing-settings";
import { api } from "@/lib/api/client";
import { omittedOrNull } from "@/lib/validation/primitives";

export const plateFeeDefaultSchema = z.object({
  sku: z.string(),
  amount: omittedOrNull(z.number()),
  taxRatePercent: z.number(),
  taxRateFromDefault: z.boolean().default(false),
});

export type PlateFeeDefault = z.infer<typeof plateFeeDefaultSchema>;

export async function lookupPlateFeeDefault(sku: string, signal?: AbortSignal) {
  const { data } = await api.get<unknown>(PRICING_API.plateLookup, { params: { sku }, signal });
  return plateFeeDefaultSchema.parse(data);
}
