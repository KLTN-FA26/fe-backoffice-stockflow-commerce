import { z } from "zod";

import { ADDRESS_GEO_SOURCE } from "@/constants";
import { PRICING_MESSAGES as M } from "@/constants/labels-pricing-settings";

import { numericText } from "@/lib/validation/pricing";

import { estimateInput } from "./distance-schemas";
import { estimateCartons } from "./selectors";

import type { AddressGeoSource } from "@/constants";

/** The test form only takes a Goong suggestion; the estimate API also accepts PIN (Goong contract 04/12). */
const geoSourceOf = (latitude: number | null): AddressGeoSource | null =>
  latitude === null ? null : ADDRESS_GEO_SOURCE;

const optionalNumber = z.union([z.literal("").transform(() => null), numericText]);
// FreightDistancePolicyRequests.Batch: one of volumeM3 or cartons, per delivery batch (plan §2.1).
export const estimateForm = z
  .object({
    warehouseId: z.string(),
    bandCode: z.string(),
    address: z.string(),
    latitude: z.number().nullable(),
    longitude: z.number().nullable(),
    batches: z.array(
      z
        .object({
          volumeM3: optionalNumber,
          cartonLines: z.array(
            z.object({
              sku: z.string().trim().min(1, M.required),
              cartons: numericText.pipe(z.number().int(M.required).positive(M.required)),
            }),
          ),
        })
        .refine((b) => (b.volumeM3 !== null) !== b.cartonLines.length > 0, M.batch),
    ),
  })
  // BE `FreightDistancePolicyService.estimate`: without a band, the distance needs the warehouse it starts from.
  .refine((v) => v.warehouseId !== "" || v.bandCode !== "", {
    message: M.warehouseOrBand,
    path: ["warehouseId"],
  })
  .transform((v) => ({
    warehouseId: v.warehouseId || null,
    bandCode: v.bandCode || null,
    latitude: v.latitude,
    longitude: v.longitude,
    geoSource: geoSourceOf(v.latitude),
    batches: v.batches.map((b) => ({
      volumeM3: b.volumeM3,
      cartons: estimateCartons(b.cartonLines),
    })),
  }))
  .pipe(estimateInput);
export type EstimateForm = z.input<typeof estimateForm>;
