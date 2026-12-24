/**
 * Yêu cầu xin giá — DTO từ BE (HOP-DONG-API §1, §2). Một schema cho mỗi bản ghi BE; parse một lần ở `api.ts`.
 * Không có giá vốn và không có xưởng ở đây (§2.2): Sale đọc cùng bản ghi; phần việc khuôn (`plates`) thì có.
 */

import {
  PRICING_REQUEST_ACTIONS,
  PRICING_REQUEST_SOURCES,
  PRICING_REQUEST_STATUSES,
} from "@/constants/quote-costing";
import { z } from "zod";

import { bePageSchema } from "@/lib/api/page-schema";
import { plateWorkSchema } from "@/lib/domain/plate-work";
import { omittedOrNull } from "@/lib/validation/primitives";

import { deliveryAddressSchema, userRefSchema } from "./ref-schemas";

export const pricingRequestStatusSchema = z.enum(PRICING_REQUEST_STATUSES);
export const pricingRequestSourceSchema = z.enum(PRICING_REQUEST_SOURCES);
/** An action the BE adds later is ignored, not a parse failure (the FE draws only the ones it knows). */
const actionSchema = z.string();
export const knownActions = (actions: readonly string[]) =>
  PRICING_REQUEST_ACTIONS.filter((action) => actions.includes(action));

export const pricingRequestRowSchema = z.object({
  id: z.string(),
  requestNumber: z.string(),
  revisionNo: z.number().int(),
  status: pricingRequestStatusSchema,
  source: pricingRequestSourceSchema,
  customerId: z.string(),
  customerName: z.string(),
  customerCode: z.string(),
  projectId: omittedOrNull(z.string()),
  projectName: omittedOrNull(z.string()),
  lineCount: z.number().int(),
  totalCartons: z.number().int(),
  batchCount: z.number().int(),
  deliveryLabel: z.string(),
  confirmedBy: userRefSchema,
  confirmedAt: z.string(),
  dueAt: omittedOrNull(z.string()),
  overdue: z.boolean(),
  costValidUntil: omittedOrNull(z.string()),
  costsReused: z.boolean(),
  quoteId: omittedOrNull(z.string()),
  quoteNumber: omittedOrNull(z.string()),
  quoteStatus: omittedOrNull(z.string()),
  version: z.number().int(),
});
export const pricingRequestPageSchema = bePageSchema(pricingRequestRowSchema);

export const pricingRequestLineSchema = z.object({
  id: z.string(),
  lineNo: z.number().int(),
  sku: z.string(),
  customerSkuId: z.string(),
  productName: omittedOrNull(z.string()),
  variantName: omittedOrNull(z.string()),
  designId: omittedOrNull(z.string()),
  designName: omittedOrNull(z.string()),
  previewUrl: omittedOrNull(z.string()),
  unitsPerCarton: z.number().int(),
  cartons: z.number().int(),
  totalUnits: z.number().int(),
  batchCartons: z.array(z.number().int()),
  amendsOrderLineId: omittedOrNull(z.string()),
  /** The plates of the SKU (plate price list §3.4): what is to be made, how many, at what price; null = nothing known. */
  plates: omittedOrNull(plateWorkSchema),
});

const stepEndSchema = z.object({ at: z.string(), by: userRefSchema, reason: z.string() });

export const pricingRequestSchema = z.object({
  id: z.string(),
  requestNumber: z.string(),
  revisionNo: z.number().int(),
  rootId: z.string(),
  revisionOfId: omittedOrNull(z.string()),
  supersededById: omittedOrNull(z.string()),
  revisions: z.array(
    z.object({
      id: z.string(),
      revisionNo: z.number().int(),
      status: pricingRequestStatusSchema,
      confirmedAt: z.string(),
    }),
  ),
  status: pricingRequestStatusSchema,
  source: pricingRequestSourceSchema,
  sourceQuoteRequestId: omittedOrNull(z.string()),
  requotedFromQuoteId: omittedOrNull(z.string()),
  requotedFromQuoteNumber: omittedOrNull(z.string()),
  requotedFromOrderId: omittedOrNull(z.string()),
  requotedFromOrderNumber: omittedOrNull(z.string()),
  amendsOrderId: omittedOrNull(z.string()),
  amendsOrderNumber: omittedOrNull(z.string()),
  customerId: z.string(),
  customerName: z.string(),
  customerCode: z.string(),
  projectId: omittedOrNull(z.string()),
  projectName: omittedOrNull(z.string()),
  batchCount: z.number().int(),
  requestedDeliveryDate: omittedOrNull(z.string()),
  deliveryDates: z.array(z.string()),
  deliveryAddress: deliveryAddressSchema,
  salesNote: omittedOrNull(z.string()),
  belowMoqNote: omittedOrNull(z.string()),
  lines: z.array(pricingRequestLineSchema),
  batches: z.array(
    z.object({
      batchNo: z.number().int(),
      cartons: z.number().int(),
      volumeM3: omittedOrNull(z.number()),
      weightKg: omittedOrNull(z.number()),
    }),
  ),
  /** §3.1: the coordinator's confirmation that the delivery schedule can be met. */
  feasibility: omittedOrNull(
    z.object({
      confirmedAt: z.string(),
      confirmedBy: userRefSchema,
      note: omittedOrNull(z.string()),
    }),
  ),
  confirmedBy: userRefSchema,
  confirmedAt: z.string(),
  routeDueAt: z.string(),
  costDueAt: omittedOrNull(z.string()),
  overdue: z.boolean(),
  costed: omittedOrNull(
    z.object({
      at: z.string(),
      by: omittedOrNull(userRefSchema),
      validUntil: z.string(),
      reusedFromId: omittedOrNull(z.string()),
      reusedFromNumber: omittedOrNull(z.string()),
    }),
  ),
  returned: omittedOrNull(stepEndSchema.extend({ from: z.enum(["ROUTING", "COSTING"]) })),
  cancelled: omittedOrNull(stepEndSchema),
  quote: omittedOrNull(
    z.object({
      id: z.string(),
      quoteNumber: z.string(),
      status: z.string(),
      version: z.number().int(),
    }),
  ),
  actions: z.array(actionSchema),
  version: z.number().int(),
});

/** `GET /pricing-requests/status-counts` (§2.3). */
export const pricingRequestCountsSchema = z
  .object({ overdue: z.number().int().default(0) })
  .catchall(z.number().int());

/** `POST /pricing-requests/{id}/quote` answers the whole `QuoteResponse`; the screen needs only where to go. */
export const drawnQuoteSchema = z.object({
  id: z.string(),
  quoteNumber: z.string(),
  status: z.string(),
});
