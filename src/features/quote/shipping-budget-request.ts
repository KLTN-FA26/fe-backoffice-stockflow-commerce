/**
 * Shipping budget of a quote — which form values go to `POST /quote-shipping-estimates/budget` (HOP-DONG-API
 * shipping-fee-2026-12-01 §3.3 Q3), what keeps the button off, and the refusals in Vietnamese. Pure.
 */

import {
  QUOTE_SHIPPING_BUDGET_LABELS as B,
  QUOTE_SHIPPING_BUDGET_MAX_LINE_CARTONS as MAX_LINE_CARTONS,
} from "@/constants/labels-quote-shipping";
import { ApiError } from "@/lib/api/error";
import { formatNumber } from "@/lib/format/number";
import { salesOwnerErrorMessage } from "@/lib/references/sales-owner-access";

import {
  batchTotals,
  effectiveSplit,
  emptyBatches,
  plannedBatchesOf,
  wholeOf,
} from "./shipping-estimate-rules";

import type { QuoteShippingBudgetInput } from "./types";

/** The form values a budget run reads (as `useWatch` hands them, possibly half filled). */
export interface BudgetSource {
  lines?: readonly { sku?: string; cartons?: string; batchCartons?: readonly string[] }[];
  plannedDeliveryBatches?: string;
  deliveryAddressId?: string;
  deliveryProvinceCode?: string;
  originWarehouseId?: string;
}

/** Why the run is off: the first one is shown under the button. */
export type BudgetBlocker = "warehouse" | "destination" | "lines" | "batches" | "overCap";

export interface BudgetRequest {
  input: QuoteShippingBudgetInput | null;
  blockers: BudgetBlocker[];
  /** Form line numbers over `/budget`'s per-line cap. */
  overCapLines: number[];
}

/**
 * The request for the form as it stands: lines with a SKU and whole cartons ≥ 1 (the rest of the form may be half
 * filled), each with its split (§1.2); the address, else the province (§1.7: a draft may estimate by province);
 * `customerId` always (required with an address when there is no quote yet, equal to the quote's otherwise).
 */
export function budgetRequest(
  source: BudgetSource,
  context: { quoteId?: string; customerId?: string },
): BudgetRequest {
  const batches = plannedBatchesOf(source.plannedDeliveryBatches);
  const lines = (source.lines ?? []).flatMap((line, index) => {
    const sku = (line.sku ?? "").trim().toUpperCase();
    const cartons = wholeOf(line.cartons);
    if (!sku || cartons === null || cartons < 1) return [];
    const typed = line.batchCartons ?? [];
    const split =
      typed.length === 0 || typed.length === batches ? effectiveSplit(line, batches) : null;
    const sum = split?.reduce((total, value) => total + value, 0);
    return [{ lineNo: index + 1, sku, cartons, split: sum === cartons ? split : null }];
  });
  const overCapLines = lines.filter((l) => l.cartons > MAX_LINE_CARTONS).map((l) => l.lineNo);
  const splits = lines.map((line) => line.split);
  const validSplits = splits.filter((split): split is number[] => split !== null);
  const badSplit =
    validSplits.length !== splits.length ||
    emptyBatches(batchTotals(validSplits, batches)).length > 0;
  // Vòng kiểm 3 (S2): cùng thứ tự với danh sách "Đủ điều kiện gửi khách" — địa chỉ giao trước, rồi kho
  const blockers: BudgetBlocker[] = [
    ...(source.deliveryAddressId || source.deliveryProvinceCode ? [] : ["destination" as const]),
    ...(source.originWarehouseId ? [] : ["warehouse" as const]),
    ...(lines.length === 0 ? ["lines" as const] : []),
    ...(lines.length > 0 && badSplit ? ["batches" as const] : []),
    ...(overCapLines.length > 0 ? ["overCap" as const] : []),
  ];
  if (blockers.length > 0 || !source.originWarehouseId)
    return { input: null, blockers, overCapLines };
  return {
    input: {
      ...(context.quoteId ? { quoteId: context.quoteId } : {}),
      ...(context.customerId ? { customerId: context.customerId } : {}),
      originWarehouseId: source.originWarehouseId,
      ...(source.deliveryAddressId
        ? { deliveryAddressId: source.deliveryAddressId }
        : { deliveryProvinceCode: source.deliveryProvinceCode }),
      plannedDeliveryBatches: batches,
      lines: lines.map((line) => ({
        sku: line.sku,
        cartons: line.cartons,
        batchCartons: line.split ?? [],
      })),
    },
    blockers,
    overCapLines,
  };
}

/** What the run was for, minus the quote / customer: the same key means the result still describes the form. */
export function budgetRequestKey(input: QuoteShippingBudgetInput | null): string {
  if (!input) return "";
  const { quoteId: _quoteId, customerId: _customerId, ...offer } = input;
  return JSON.stringify(offer);
}

/** The sentence under the run button for the first blocker. */
export function budgetBlockerMessage(request: BudgetRequest): string | null {
  const first = request.blockers[0];
  if (!first) return null;
  if (first === "overCap")
    return B.needs.lineOverCap(request.overCapLines.join(", "), formatNumber(MAX_LINE_CARTONS));
  return B.needs[first];
}

type KnownError = Exclude<keyof typeof B.errors, "fallback">;
const isKnown = (code: string): code is KnownError => code !== "fallback" && code in B.errors;

/**
 * Q3 / Q4 errors → Vietnamese; never the BE's English sentence. Another salesperson's customer (14 BR-25) reads as on
 * every quote screen.
 */
export function shippingBudgetErrorMessage(error: unknown): string {
  const owned = salesOwnerErrorMessage(error);
  if (owned) return owned;
  const band = bandRefusal(error);
  // The 400's top message is the generic validation one; the FE sentence names the reason and the next step.
  if (band) return B.errors[band];
  if (error instanceof ApiError && isKnown(error.code)) return B.errors[error.code];
  return B.errors.fallback;
}

/** BE field codes of a hand band refused (pricing round 2 item 6) → the key of its Vietnamese fallback. */
const BAND_REFUSALS = {
  BandByHandWithRoad: "bandByHandWithRoad",
  OpenBandByHand: "openBandByHand",
  Unknown: "unknownBand",
} as const;

/**
 * The BE names the hand band's field two ways: `FreightDistancePolicyService` refuses `distanceBandCode`
 * (`BandByHandWithRoad`), `FreightDistancePricing.price` refuses `bandCode` (`Unknown`, `OpenBandByHand`).
 */
const BAND_FIELDS = ["distanceBandCode", "bandCode"] as const;

function bandFieldCode(error: unknown): string | null {
  if (!(error instanceof ApiError) || error.status !== 400) return null;
  for (const field of BAND_FIELDS) {
    const code = error.fieldCodes?.[field];
    if (code) return code;
    if (error.fieldErrors?.[field]) return "";
  }
  return null;
}

/**
 * A 400 on the hand band's field, whatever its code: the band held is no good, so the hook drops it and the next run
 * asks the distance again (else the stale band would be sent forever).
 */
export function isBandFieldError(error: unknown): boolean {
  return bandFieldCode(error) !== null;
}

/**
 * A band chosen by hand that the BE refused for a known reason: the route has a road distance now
 * (`BandByHandWithRoad`), the band charges per extra km and needs one (`OpenBandByHand`), or the policy in force has no
 * such band any more (`Unknown`).
 */
export function bandRefusal(
  error: unknown,
): (typeof BAND_REFUSALS)[keyof typeof BAND_REFUSALS] | null {
  const code = bandFieldCode(error);
  return code && code in BAND_REFUSALS ? BAND_REFUSALS[code as keyof typeof BAND_REFUSALS] : null;
}
