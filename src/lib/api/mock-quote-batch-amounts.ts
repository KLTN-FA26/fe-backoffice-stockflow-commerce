/**
 * `QuoteResponse.batchAmounts` in the mock (HOP-DONG-API 2026-12-18 §6.7): the indicative amount of each delivery batch -
 * goods Σ batchCartons[k] × cartonPrice, surcharge Σ batchCartons[k] × cartonSurchargePerCarton, every plate fee in batch
 * 1, tax at each line's / fee's rate. Empty while a line or a plate fee is unpriced or a line has no batch split, and
 * each batch dated from the request (BE `QuoteService.batchAmounts` / `batchDate`).
 */

import { percentOf } from "./mock-quote-money";

interface BatchLine {
  lineNo: number;
  sku: string;
  unitsPerCarton: number;
  cartonPrice: number | null;
  taxRate: number | null;
  batchCartons: number[] | null;
  cartonSurchargePerCarton: number | null;
}

interface BatchFee {
  kind: string;
  amount: number | null;
  taxRate: number | null;
}

/** The request's date for batch `k` (0-based): its dates, or its one date for one batch (BE `batchDate`). */
export interface BatchDates {
  deliveryDates: readonly string[];
  requestedDeliveryDate: string | null;
  batchCount: number;
}

const batchDate = (dates: BatchDates | null, at: number): string | null => {
  if (!dates) return null;
  if (at < dates.deliveryDates.length) return dates.deliveryDates[at] ?? null;
  return at === 0 && dates.batchCount === 1 ? dates.requestedDeliveryDate : null;
};

export function mockBatchAmounts(
  lines: readonly BatchLine[],
  fees: readonly BatchFee[],
  plannedBatches: number,
  dates: BatchDates | null = null,
) {
  const batches = Math.max(1, plannedBatches);
  const plates = fees.filter((fee) => fee.kind === "PLATE_FEE");
  if (
    lines.length === 0 ||
    lines.some((line) => line.cartonPrice === null || line.batchCartons?.length !== batches) ||
    plates.some((fee) => fee.amount === null)
  )
    return [];
  return Array.from({ length: batches }, (_, at) => {
    let goods = 0;
    let surcharge = 0;
    let tax = 0;
    let cartons = 0;
    let units = 0;
    const rows = lines.map((line) => {
      const count = line.batchCartons?.[at] ?? 0;
      const amount = count * (line.cartonPrice ?? 0);
      const extra = count * (line.cartonSurchargePerCarton ?? 0);
      goods += amount;
      surcharge += extra;
      tax += percentOf(amount + extra, line.taxRate ?? 0);
      cartons += count;
      units += count * line.unitsPerCarton;
      return {
        lineNo: line.lineNo,
        sku: line.sku,
        cartons: count,
        cartonPrice: line.cartonPrice,
        amount,
      };
    });
    const plateFees = at === 0 ? plates.reduce((sum, fee) => sum + (fee.amount ?? 0), 0) : 0;
    if (at === 0) for (const fee of plates) tax += percentOf(fee.amount ?? 0, fee.taxRate ?? 0);
    return {
      batchNo: at + 1,
      deliveryDate: batchDate(dates, at),
      cartons,
      units,
      goods,
      surcharge,
      plateFees,
      tax,
      total: goods + surcharge + plateFees + tax,
      lines: rows,
    };
  });
}
