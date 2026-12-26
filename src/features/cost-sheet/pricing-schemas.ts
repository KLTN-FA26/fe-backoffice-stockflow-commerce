/**
 * Costing of one pricing request — DTO schemas of the HTTP contract (HOP-DONG-API §4.1 `CostingFacts`, §4.3
 * `PricingCostsResponse`). Money whole VND, volumes m³, weights kg, days `YYYY-MM-DD`. Fields the contract marks `T?`
 * are `nullish` (the BE leaves nulls out).
 */

import { z } from "zod";

import { PRICING_REQUEST_STATUSES } from "@/constants/quote-costing";
import { bePageSchema } from "@/lib/api/page-schema";
import { omittedOrNull } from "@/lib/validation/primitives";

export const pricingRequestStatusSchema = z.enum(PRICING_REQUEST_STATUSES);

/**
 * `WarehouseRef`: the address is what the Accountant prices freight from. Fixed facts (owner 20/12): every ACTIVE
 * warehouse and, per line, those able to print it in a workshop of their own (ADR-0023); none is marked or chosen.
 */
const placeRefSchema = z.object({
  id: z.string(),
  code: z.string(),
  name: z.string(),
  address: z.string().nullish(),
});

const userRefSchema = z.object({ id: z.string(), name: z.string() });

/** `DeliveryAddress`: `label` is the one line shown. */
const deliveryAddressSchema = z.object({
  addressId: z.string(),
  recipientName: z.string(),
  phone: z.string(),
  label: z.string(),
});

const inkSchema = z.object({
  hex: z.string(),
  name: z.string().nullish(),
  ref: z.string().nullish(),
  white: z.boolean(),
  spot: z.boolean(),
  special: z.boolean(),
});

const plateSetSchema = z.object({
  id: z.string(),
  status: z.string(),
  expired: z.boolean(),
  plateReuse: z.string(),
  plateCost: z.number().nullish(),
  feeState: z.string().nullish(),
  /** The warehouse whose workshop keeps the plates. */
  holder: placeRefSchema.nullish(),
});

const cartonSchema = z.object({
  lengthMm: z.number(),
  widthMm: z.number(),
  heightMm: z.number(),
  weightKg: z.number().nullish(),
  volumeM3: z.number(),
});

export const costingFactsLineSchema = z.object({
  lineId: z.string(),
  lineNo: z.number().int(),
  sku: z.string(),
  productName: z.string().nullish(),
  variantName: z.string().nullish(),
  material: z.string().nullish(),
  /** Null: the approved design names no method. */
  printMethodCode: omittedOrNull(z.string()),
  printMethodName: omittedOrNull(z.string()),
  layout: z.string().nullish(),
  modelKind: z.string().nullish(),
  colourCount: z.number().int().nullish(),
  inks: z.array(inkSchema).default([]),
  plateCount: z.number().int().nullish(),
  plateSet: plateSetSchema.nullish(),
  /** Every ACTIVE warehouse able to print this line. */
  warehouses: z.array(placeRefSchema),
  unitsPerCarton: z.number().int(),
  cartons: z.number().int(),
  totalUnits: z.number().int(),
  carton: cartonSchema.nullish(),
  totalVolumeM3: z.number().nullish(),
  totalWeightKg: z.number().nullish(),
  batchCartons: z.array(z.number().int()),
  files: z.object({
    printReadyUrl: z.string().nullish(),
    technicalSpecUrl: z.string().nullish(),
  }),
});

export const costingFactsSchema = z.object({
  pricingRequestId: z.string(),
  requestNumber: z.string(),
  status: pricingRequestStatusSchema,
  version: z.number().int(),
  customer: z.object({
    id: z.string(),
    code: omittedOrNull(z.string()),
    name: omittedOrNull(z.string()),
  }),
  deliveryAddress: deliveryAddressSchema,
  batchCount: z.number().int(),
  requestedDeliveryDate: z.string().nullish(),
  deliveryDates: z.array(z.string()).default([]),
  batches: z.array(
    z.object({
      batchNo: z.number().int(),
      cartons: z.number().int(),
      volumeM3: z.number().nullish(),
      weightKg: z.number().nullish(),
    }),
  ),
  /** §3.1: the coordinator's note at the confirmation. */
  feasibilityNote: z.string().nullish(),
  /** HOP-DONG-API-L6 §F(1): lý do Sale ghi khi có dòng dưới MOQ. */
  belowMoqNote: z.string().nullish(),
  warehouses: z.array(placeRefSchema).default([]),
  lines: z.array(costingFactsLineSchema),
  totals: z.object({
    cartons: z.number().int(),
    units: z.number().int(),
    volumeM3: z.number().nullish(),
    weightKg: z.number().nullish(),
  }),
  copyText: z.string(),
});

/** A row of `GET /pricing-requests` (§2.1), as much as "Kế tiếp" after a cost entry names. */
export const costingQueueSchema = bePageSchema(
  z.object({ id: z.string(), requestNumber: z.string(), revisionNo: z.number().int() }),
);

/** `PricingCostsResponse` (§4.3): one cost per line, its band, the line's sheet history. */
export const pricingCostsSchema = z.object({
  pricingRequestId: z.string(),
  status: pricingRequestStatusSchema,
  version: z.number().int(),
  lines: z.array(
    z.object({
      lineId: z.string(),
      sku: z.string(),
      costSheetId: z.string(),
      unitCost: z.number(),
      validFrom: z.string(),
      validUntil: z.string(),
      origin: z.string(),
      enteredBy: userRefSchema.nullish(),
      enteredAt: z.string(),
      suggestedUnitPrice: z.number(),
      floorUnitPrice: z.number(),
      history: z
        .array(
          z.object({
            costSheetId: z.string(),
            unitCost: z.number(),
            origin: z.string(),
            validUntil: z.string(),
            status: z.string(),
          }),
        )
        .default([]),
    }),
  ),
  reusedFrom: z.object({ id: z.string(), requestNumber: z.string() }).nullish(),
});
