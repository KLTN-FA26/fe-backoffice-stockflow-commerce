/**
 * "Khoá phương án" — what the Production Coordinator decides on (HOP-DONG-API 18/12 §3.1) and the route change (§5).
 * The system suggests nothing: `prefill` is only what was chosen last time for the same customer's SKUs.
 */

import { ROUTE_CHANGE_STATUSES } from "@/constants/quote-costing";
import { z } from "zod";

import { bePageSchema } from "@/lib/api/page-schema";
import { omittedOrNull } from "@/lib/validation/primitives";

import {
  deliveryAddressSchema,
  producerRefSchema,
  routeSchema,
  routeVersionSchema,
  userRefSchema,
  warehouseRefSchema,
} from "./ref-schemas";
import { pricingRequestStatusSchema } from "./schemas";

const num = omittedOrNull(z.number());

export const routingWarehouseSchema = z.object({
  id: z.string(),
  code: z.string(),
  name: z.string(),
  address: omittedOrNull(z.string()),
  active: z.boolean(),
  capacityM3: num,
  occupiedM3: num,
  incomingM3: num,
  projectedFreeM3: num,
  freeIfAllApprovedM3: num,
  fitsRequest: omittedOrNull(z.boolean()),
});

export const routingProducerSchema = z.object({
  producer: producerRefSchema,
  standardLeadDays: z.number().int(),
  methodLeadDays: omittedOrNull(z.number().int()),
  methodMinOrderQuantity: omittedOrNull(z.number().int()),
  holdsPlates: z.boolean(),
  plateHeldByOther: z.boolean(),
  missingAddress: z.boolean(),
});

export const routingLineSchema = z.object({
  lineId: z.string(),
  sku: z.string(),
  productName: omittedOrNull(z.string()),
  designName: omittedOrNull(z.string()),
  printMethodCode: z.string(),
  printMethodName: z.string(),
  layout: omittedOrNull(z.string()),
  colourCount: omittedOrNull(z.number().int()),
  plateCount: omittedOrNull(z.number().int()),
  cartons: z.number().int(),
  volumeM3: num,
  plateSet: omittedOrNull(
    z.object({
      id: z.string(),
      status: z.string(),
      expired: z.boolean(),
      holder: omittedOrNull(producerRefSchema),
    }),
  ),
  producers: z.array(routingProducerSchema),
});

export const routingViewSchema = z.object({
  pricingRequestId: z.string(),
  requestNumber: z.string(),
  status: pricingRequestStatusSchema,
  version: z.number().int(),
  totalCartons: z.number().int(),
  totalVolumeM3: num,
  totalWeightKg: num,
  deliveryAddress: deliveryAddressSchema,
  batches: z.array(
    z.object({ batchNo: z.number().int(), cartons: z.number().int(), volumeM3: num }),
  ),
  warehouses: z.array(routingWarehouseSchema),
  lines: z.array(routingLineSchema),
  prefill: omittedOrNull(
    z.object({
      fromRequestId: z.string(),
      fromRequestNumber: z.string(),
      warehouseId: z.string(),
      producerBySku: z.record(z.string(), z.string()),
    }),
  ),
  currentRoute: omittedOrNull(routeSchema),
  routeHistory: z.array(routeVersionSchema),
  /** HOP-DONG-API-L6 §F(1): lý do Sale ghi khi có dòng dưới MOQ. */
  belowMoqNote: omittedOrNull(z.string()),
});

export const routeChangeStatusSchema = z.enum(ROUTE_CHANGE_STATUSES);

export const routeChangeSchema = z.object({
  id: z.string(),
  pricingRequestId: z.string(),
  requestNumber: z.string(),
  customerName: z.string(),
  orderId: omittedOrNull(z.string()),
  orderNumber: omittedOrNull(z.string()),
  status: routeChangeStatusSchema,
  reason: z.string(),
  fromRoute: routeSchema,
  warehouse: omittedOrNull(warehouseRefSchema),
  lines: z.array(
    z.object({
      lineId: z.string(),
      sku: z.string(),
      fromProducer: producerRefSchema,
      toProducer: omittedOrNull(producerRefSchema),
      currentUnitCost: num,
      proposedUnitCost: num,
      rose: omittedOrNull(z.boolean()),
    }),
  ),
  costRose: omittedOrNull(z.boolean()),
  costValidUntil: omittedOrNull(z.string()),
  costNote: omittedOrNull(z.string()),
  requestedBy: userRefSchema,
  requestedAt: z.string(),
  costedBy: omittedOrNull(userRefSchema),
  costedAt: omittedOrNull(z.string()),
  decidedBy: omittedOrNull(userRefSchema),
  decidedAt: omittedOrNull(z.string()),
  decisionNote: omittedOrNull(z.string()),
  withdrawnBy: omittedOrNull(userRefSchema),
  withdrawnAt: omittedOrNull(z.string()),
  withdrawReason: omittedOrNull(z.string()),
  appliedRouteNo: omittedOrNull(z.number().int()),
  orderEffects: omittedOrNull(
    z.object({
      cancelledProductionOrderIds: z.array(z.string()),
      shippingWarehouseChanged: z.boolean(),
    }),
  ),
  version: z.number().int(),
});
export const routeChangePageSchema = bePageSchema(routeChangeSchema);
