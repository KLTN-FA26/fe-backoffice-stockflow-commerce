/**
 * "Lãi / lỗ vận chuyển" of an order (pricing plan 2026-12-03 §5): `GET /orders/{orderId}/freight-margin`
 * (`reporting-freight-pnl:READ` since the owner decision of 2026-12-04; 404 NOT_FOUND, 409
 * CUSTOMER_OWNED_BY_OTHER_SALES). Schema, call and hook in one place: the card is its only reader. Read leniently: a status or reason the screen does not know reads "UNKNOWN".
 */

import { useQuery } from "@tanstack/react-query";
import { z } from "zod";

import { ORDER_FREIGHT_MARGIN_PATH } from "@/constants/labels-order-freight-margin";
import {
  FREIGHT_ESTIMATE_STATUSES,
  FREIGHT_NOT_PRICED_REASONS,
  ORDER_STATUS_UNKNOWN,
} from "@/constants/statuses";
import { api } from "@/lib/api/client";
import { QUERY_TIMES } from "@/lib/api/query-client";
import { omittedOrNull } from "@/lib/validation/primitives";

import { orderPath } from "./api";
import { tolerantEnum } from "./order-base-schemas";
import { orderKeys } from "./queries";

const money = omittedOrNull(z.number());

const freightMarginBatchSchema = z.object({
  batchNo: z.number().int(),
  charged: money,
  vehicleCost: money,
  vehicleBudget: money,
  distanceFee: money,
  margin: money,
});

export const orderFreightMarginSchema = z.object({
  orderId: z.string(),
  orderNumber: omittedOrNull(z.string()),
  quoteId: omittedOrNull(z.string()),
  quoteRevision: omittedOrNull(z.number().int()),
  budgetStatus: omittedOrNull(tolerantEnum(FREIGHT_ESTIMATE_STATUSES, ORDER_STATUS_UNKNOWN)),
  notPricedReason: omittedOrNull(tolerantEnum(FREIGHT_NOT_PRICED_REASONS, ORDER_STATUS_UNKNOWN)),
  contingencyPercent: money,
  shippingFeeCharged: money,
  vehicleCost: money,
  vehicleBudget: money,
  distanceFee: money,
  margin: money,
  marginPercent: money,
  batches: z
    .array(freightMarginBatchSchema)
    .nullish()
    .transform((value) => value ?? []),
});

export type OrderFreightMargin = z.infer<typeof orderFreightMarginSchema>;

export const freightMarginKey = (orderId: string) =>
  [...orderKeys.all, "freight-margin", orderId] as const;

export async function getOrderFreightMargin(orderId: string, signal?: AbortSignal) {
  const { data } = await api.get<unknown>(orderPath(orderId, ORDER_FREIGHT_MARGIN_PATH), {
    signal,
  });
  return orderFreightMarginSchema.parse(data);
}

/** Read only for a holder of the code (callers gate; `enabled: false` makes no request). */
export function useOrderFreightMargin(orderId: string, enabled: boolean) {
  return useQuery({
    queryKey: freightMarginKey(orderId),
    queryFn: ({ signal }) => getOrderFreightMargin(orderId, signal),
    enabled,
    ...QUERY_TIMES.detail,
  });
}
