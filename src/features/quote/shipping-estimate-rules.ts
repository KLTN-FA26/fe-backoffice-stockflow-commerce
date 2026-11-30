/**
 * Sales shipping estimate — pure helpers (HOP-DONG-API-2 §C5, E-BO2): which form lines go to SE1 / SE2, the instant
 * "N thùng · X m³ · Y kg" line, and the SE2 refusals in Vietnamese (§B1.2).
 */

import {
  QUOTE_SHIPPING_ESTIMATE_MAX_LINE_CARTONS as MAX_LINE_CARTONS,
  QUOTE_SHIPPING_LABELS as L,
} from "@/constants/labels-quote-shipping";
import { ApiError } from "@/lib/api/error";
import { formatFixed, formatNumber } from "@/lib/format/number";
import { salesOwnerErrorMessage } from "@/lib/references/sales-owner-access";

import type { ShippingEstimateLine, VehicleOption } from "./shipping-estimate-schemas";

/** SE1 / SE2 accept 1..50 lines. */
const MAX_LINES = 50;
const INT = /^\d+$/;

type FormLine = { sku?: string; cartons?: string };

/** The form lines an estimate takes, each with its 1-based line number on the form. */
function estimableLines(
  lines: readonly FormLine[] | undefined,
): (ShippingEstimateLine & { lineNo: number })[] {
  return (lines ?? [])
    .map((line, index) => ({
      sku: (line.sku ?? "").trim().toUpperCase(),
      cartons: (line.cartons ?? "").trim(),
      lineNo: index + 1,
    }))
    .filter((line) => line.sku !== "" && INT.test(line.cartons) && Number(line.cartons) >= 1)
    .slice(0, MAX_LINES)
    .map((line) => ({ sku: line.sku, cartons: Number(line.cartons), lineNo: line.lineNo }));
}

/**
 * Only lines with a SKU and a whole number of cartons ≥ 1 are estimated (E-BO2); the rest of the form may still be half
 * filled. SKUs are sent as the quote body sends them (trimmed, upper case).
 */
export function toEstimateLines(lines: readonly FormLine[] | undefined): ShippingEstimateLine[] {
  return estimableLines(lines).map(({ sku, cartons }) => ({ sku, cartons }));
}

/** The form's line number of each line `toEstimateLines` sends, in the same order (to name a refused request line). */
export function estimateLineNumbers(lines: readonly FormLine[] | undefined): number[] {
  return estimableLines(lines).map((line) => line.lineNo);
}

/**
 * The form lines over the per-line cap (BE `@Max(3000)`, BE-2 review S2-1): SE1 and SE2 would refuse them with 400, so
 * the box sends nothing while one is there and names them instead. A quote line may still carry more cartons.
 */
export function overCapLineNumbers(lines: readonly FormLine[] | undefined): number[] {
  return estimableLines(lines)
    .filter((line) => line.cartons > MAX_LINE_CARTONS)
    .map((line) => line.lineNo);
}

/** "Dòng 2, 4: quá 3.000 thùng — …" for the lines over the per-line cap. */
export function overCapMessage(lineNos: readonly number[]): string {
  return L.lineOverCap(lineNos.join(", "), formatNumber(MAX_LINE_CARTONS));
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

/** A BE field error on a request line's cartons, `lines[2].cartons`: captures the line's index. */
const REQUEST_LINE_CARTONS = /^lines\[(\d+)\]\.cartons$/;

/**
 * SE2 / SE3 errors → Vietnamese; never the BE's English sentence. Another salesperson's quote (409
 * `CUSTOMER_OWNED_BY_OTHER_SALES`, 14 BR-25) reads as on every quote screen. A 400 on a request line's cartons (over the
 * per-line cap) names the form's line: `lineNos[i]` is the form line number of request line `i`
 * (`estimateLineNumbers`).
 */
export function shippingEstimateErrorMessage(
  error: unknown,
  lineNos: readonly number[] = [],
): string {
  const owned = salesOwnerErrorMessage(error);
  if (owned) return owned;
  if (!(error instanceof ApiError)) return L.errors.fallback;
  if (isKnown(error.code)) return L.errors[error.code];
  if (error.code === "VALIDATION_FAILED") {
    const index = Object.keys(error.fieldErrors ?? {})
      .map((field) => REQUEST_LINE_CARTONS.exec(field)?.[1])
      .find((match) => match !== undefined);
    if (index !== undefined) return overCapMessage([lineNos[Number(index)] ?? Number(index) + 1]);
  }
  return L.errors.fallback;
}
