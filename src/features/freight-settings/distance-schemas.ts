import { z } from "zod";

import { ADDRESS_GEO_SOURCES } from "@/constants";
import { PRICING_MESSAGES as M } from "@/constants/labels-pricing-settings";
import { PRICING_LIMITS as N } from "@/constants/pricing-settings";
import { FREIGHT_DISTANCE_STATUSES } from "@/constants/statuses";

import { bePageSchema } from "@/lib/api/page-schema";
import {
  moneyText,
  nullableMoneyText,
  numericText,
  pricingMoney,
  settingNote,
} from "@/lib/validation/pricing";
import { omittedOrNull } from "@/lib/validation/primitives";

export const bandDto = z
  .object({
    bandNo: z.number().int(),
    code: z.string(),
    fromKm: z.number(),
    toKm: omittedOrNull(z.number()),
    dropFee: z.number(),
    pricePerM3: z.number(),
    pricePerExtraKm: omittedOrNull(z.number()),
  })
  .strict();
export const policyDto = z
  .object({
    id: z.string(),
    versionNo: z.number().int(),
    bands: z.array(bandDto),
    minimumFee: z.number(),
    roundingStep: z.number(),
    note: omittedOrNull(z.string()),
    savedAt: z.string(),
    savedByName: omittedOrNull(z.string()),
  })
  .strict();
export const policyPageDto = bePageSchema(policyDto).strict();
const bandInput = bandDto
  .omit({ bandNo: true, fromKm: true })
  .extend({
    code: z
      .string()
      .trim()
      .regex(/^[A-Z0-9]{1,10}$/, M.code),
    toKm: z.number().positive(M.bands).max(N.km, M.bands).nullable(),
    dropFee: pricingMoney,
    pricePerM3: pricingMoney,
    pricePerExtraKm: pricingMoney.nullable(),
  })
  .strict();
// Pricing plan §2.3 / BE FreightDistancePolicy.of: starts at zero, next start = previous end.
export const policyInput = z
  .object({
    versionNo: z.number().int().nonnegative(),
    bands: z.array(bandInput).min(1, M.bands).max(N.bands, M.bands),
    minimumFee: pricingMoney,
    roundingStep: pricingMoney.min(1, M.rounding).max(N.roundingStep, M.rounding),
    note: settingNote.min(1, M.noteRequired),
  })
  .strict()
  .superRefine((v, ctx) => {
    let from = 0;
    const codes = new Set<string>();
    v.bands.forEach((b, i) => {
      const last = i === v.bands.length - 1;
      if (codes.has(b.code))
        ctx.addIssue({ code: "custom", path: ["bands", i, "code"], message: M.code });
      codes.add(b.code);
      if (
        last !== (b.toKm === null) ||
        (b.toKm !== null && (b.toKm <= from || Number(b.toKm.toFixed(N.kmDecimals)) !== b.toKm))
      )
        ctx.addIssue({ code: "custom", path: ["bands", i, "toKm"], message: M.bands });
      if (!last && b.pricePerExtraKm !== null)
        ctx.addIssue({ code: "custom", path: ["bands", i, "pricePerExtraKm"], message: M.extra });
      from = b.toKm ?? from;
    });
  });
export const policyForm = z
  .object({
    versionNo: z.number(),
    bands: z.array(
      z.object({
        code: z.string(),
        toKm: z.union([z.literal("").transform(() => null), numericText]),
        dropFee: moneyText,
        pricePerM3: moneyText,
        pricePerExtraKm: nullableMoneyText,
      }),
    ),
    minimumFee: moneyText,
    roundingStep: moneyText,
    note: settingNote,
  })
  .pipe(policyInput);
export const originDto = z
  .object({
    warehouseId: z.string(),
    warehouseCode: z.string(),
    warehouseName: z.string(),
    address: omittedOrNull(z.string()),
    latitude: omittedOrNull(z.number()),
    longitude: omittedOrNull(z.number()),
    geoSource: omittedOrNull(z.string()),
    version: omittedOrNull(z.number().int()),
    updatedAt: omittedOrNull(z.string()),
    updatedByName: omittedOrNull(z.string()),
  })
  .strict();
/** BE `FreightDistancePolicyResponses.OriginChange`: one departure point change, before (absent the first time) → after. */
export const originChangeDto = z.object({
  warehouseId: z.string(),
  addressBefore: omittedOrNull(z.string()),
  latitudeBefore: omittedOrNull(z.number()),
  longitudeBefore: omittedOrNull(z.number()),
  addressAfter: omittedOrNull(z.string()),
  latitudeAfter: z.number(),
  longitudeAfter: z.number(),
  changedBy: omittedOrNull(z.string()),
  changedByName: omittedOrNull(z.string()),
  changedAt: z.string(),
});
// FreightDistancePolicyRequests.Origin / GeoPoint (Goong contract 04/12): a Goong suggestion or a pin dragged on the map.
export const originInput = z
  .object({
    version: z.number().int().nullable(),
    address: settingNote,
    latitude: z.number().min(N.latitudeMin, M.point).max(N.latitudeMax, M.point),
    longitude: z.number().min(N.longitudeMin, M.point).max(N.longitudeMax, M.point),
    geoSource: z.enum(ADDRESS_GEO_SOURCES),
  })
  .strict();
export const estimateInput = z
  .object({
    warehouseId: z.string().nullable(),
    latitude: originInput.shape.latitude.nullable(),
    longitude: originInput.shape.longitude.nullable(),
    // Goong contract 04/12: the estimate also accepts a dragged pin.
    geoSource: z.enum(ADDRESS_GEO_SOURCES).nullable(),
    bandCode: z.string().nullable(),
    batches: z
      .array(
        z
          .object({
            volumeM3: z.number().positive(M.required).nullable(),
            cartons: z.record(z.string(), z.number().int().positive()).nullable(),
          })
          // Pricing plan §2.1 / FreightDistancePolicyService.volume: supply volume OR SKU cartons.
          .refine(
            (b) =>
              (b.volumeM3 !== null) !== (b.cartons !== null && Object.keys(b.cartons).length > 0),
            M.batch,
          ),
      )
      .min(1)
      .max(N.batches),
  })
  .strict()
  // 18 BR-13 / GeoPoint.ofNullable: coordinates and source are all supplied or all absent.
  .refine(
    (v) =>
      (v.latitude === null && v.longitude === null && v.geoSource === null) ||
      (v.latitude !== null && v.longitude !== null && v.geoSource !== null),
    M.point,
  );
export const batchFeeDto = z
  .object({
    batchNo: z.number().int(),
    volumeM3: z.number(),
    dropFee: z.number(),
    volumeFee: z.number(),
    extraKmFee: z.number(),
    subtotal: z.number(),
    minimumApplied: z.boolean(),
    fee: z.number(),
  })
  .strict();
export const estimateDto = z
  .object({
    policyId: z.string(),
    distanceStatus: omittedOrNull(z.enum(FREIGHT_DISTANCE_STATUSES)),
    distanceKm: omittedOrNull(z.number()),
    policyVersionNo: omittedOrNull(z.number().int()),
    bandCode: omittedOrNull(z.string()),
    bandChosenByHand: z.boolean(),
    minimumFee: omittedOrNull(z.number()),
    roundingStep: omittedOrNull(z.number()),
    batches: z.array(batchFeeDto),
    total: omittedOrNull(z.number()),
  })
  .strict();
