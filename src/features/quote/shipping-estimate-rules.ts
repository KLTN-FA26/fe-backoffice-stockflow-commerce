/**
 * Sales shipping estimate — pure helpers (HOP-DONG-API-2 §C5, E-BO2): which form lines go to SE1 / SE2, the instant
 * "N thùng · X m³ · Y kg" line, and the SE2 refusals in Vietnamese (§B1.2).
 */

import { QUOTE_SHIPPING_LABELS as L } from "@/constants/labels-quote-shipping";
import { ApiError } from "@/lib/api/error";
import { formatFixed, formatNumber } from "@/lib/format/number";

import type { ShippingEstimateLine, VehicleOption } from "./shipping-estimate-schemas";

/** SE1 / SE2 accept 1..50 lines. */
const MAX_LINES = 50;
const INT = /^\d+$/;

/**
 * Only lines with a SKU and a whole number of cartons ≥ 1 are estimated (E-BO2); the rest of the form may still be half
 * filled. SKUs are sent as the quote body sends them (trimmed, upper case).
 */
export function toEstimateLines(
  lines: readonly { sku?: string; cartons?: string }[] | undefined,
): ShippingEstimateLine[] {
  return (lines ?? [])
    .map((line) => ({
      sku: (line.sku ?? "").trim().toUpperCase(),
      cartons: (line.cartons ?? "").trim(),
    }))
    .filter((line) => line.sku !== "" && INT.test(line.cartons) && Number(line.cartons) >= 1)
    .slice(0, MAX_LINES)
    .map((line) => ({ sku: line.sku, cartons: Number(line.cartons) }));
}

/** The planned batch count to estimate per batch with: the form's 1..20 value, else 1 (the BE default). */
export function plannedBatchesOf(value: string | undefined): number {
  const n = INT.test((value ?? "").trim()) ? Number(value) : 1;
  return n >= 1 && n <= 20 ? n : 1;
}

export function totalsText(totals: {
  cartons: number;
  volumeM3: number;
  weightKg: number;
}): string {
  return L.totals(
    formatNumber(totals.cartons),
    formatFixed(totals.volumeM3, 3),
    formatFixed(totals.weightKg, 1),
  );
}

/** What an option's vehicles would cost: vehicles × the reference rental price; null when the type has no price. */
export function vehicleOptionTotal(option: VehicleOption): number | null {
  return option.rentalPrice == null ? null : option.vehicles * option.rentalPrice;
}

/**
 * The option to suggest (QUYET-DINH B9): the business hires its own vehicles, so the estimate leads with what costs it
 * least. Only a complete option (every carton placed — a search that ran out of its budget but placed them all counts,
 * BE-2 review business Q1), planned in time (not `timedOut`) and with a price can be it; the cheapest total wins, the
 * first in the list on a tie. The BE already answers cheapest complete first, but an estimate stored before that rule is
 * in its old order, so the cost is compared here rather than the first row taken. Null when none qualifies.
 */
export function suggestedVehicleOption(options: readonly VehicleOption[]): VehicleOption | null {
  let best: VehicleOption | null = null;
  let bestTotal = Number.POSITIVE_INFINITY;
  for (const option of options) {
    const total = vehicleOptionTotal(option);
    if (option.unplacedCartons > 0 || option.timedOut || total == null) continue;
    if (total < bestTotal) {
      best = option;
      bestTotal = total;
    }
  }
  return best;
}

type KnownError = Exclude<keyof typeof L.errors, "fallback">;
const isKnown = (code: string): code is KnownError => code !== "fallback" && code in L.errors;

/** SE2 errors → Vietnamese; never the BE's English sentence. */
export function shippingEstimateErrorMessage(error: unknown): string {
  if (error instanceof ApiError && isKnown(error.code)) return L.errors[error.code];
  return L.errors.fallback;
}
