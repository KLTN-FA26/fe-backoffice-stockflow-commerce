/** Delivery facts of a quote — pure helpers. */

import { formatPhone } from "@/lib/format";

import type { Quote, QuoteBatchAmount, QuoteDeliveryAddress } from "./types";

/**
 * A delivery address snapshot in one line: the request's own `label` when it sent one, else recipient, phone, street,
 * ward, province (empty parts left out).
 */
export function formatDeliveryAddress(address: QuoteDeliveryAddress): string {
  if (address.label) return address.label;
  return [
    address.recipientName,
    address.phone && formatPhone(address.phone),
    address.line1,
    address.line2,
    address.wardName,
    address.provinceName,
  ]
    .filter(Boolean)
    .join(", ");
}

/** The same snapshot as the two facts a paper keeps apart: who receives, and where (the request's `label` failing that). */
export function deliveryAddressParts(address: QuoteDeliveryAddress): {
  recipient: { name: string | null; phone: string | null } | null;
  place: string;
} {
  const recipient = { name: address.recipientName || null, phone: address.phone || null };
  const place = [address.line1, address.line2, address.wardName, address.provinceName]
    .filter(Boolean)
    .join(", ");
  return {
    recipient: recipient.name || recipient.phone ? recipient : null,
    place: place || formatDeliveryAddress(address),
  };
}

/** One row of the batch table: the BE's indicative amounts, or only the cartons while a line is unpriced. */
export interface BatchPlanRow {
  batchNo: number;
  deliveryDate: string | null;
  cartons: number;
  amounts: QuoteBatchAmount | null;
}

/**
 * The rows of "Theo đợt giao" (HOP-DONG-API 2026-12-18 §6.7): `batchAmounts` when the BE sent them (every line priced),
 * else the cartons of each batch summed over the lines' `batchCartons`, money left to the next save.
 */
export function batchPlanRows(quote: Pick<Quote, "batchAmounts" | "lines">): BatchPlanRow[] {
  if (quote.batchAmounts.length > 0)
    return quote.batchAmounts.map((batch) => ({
      batchNo: batch.batchNo,
      deliveryDate: batch.deliveryDate,
      cartons: batch.cartons,
      amounts: batch,
    }));
  const totals: number[] = [];
  for (const line of quote.lines)
    (line.batchCartons ?? []).forEach((cartons, index) => {
      totals[index] = (totals[index] ?? 0) + cartons;
    });
  return totals.map((cartons, index) => ({
    batchNo: index + 1,
    deliveryDate: null,
    cartons,
    amounts: null,
  }));
}
