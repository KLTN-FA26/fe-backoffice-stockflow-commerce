/**
 * Quote pricing — pure helpers of the pricing plan 2026-12-03 (§2 shipping fee by distance, §4 surcharge per carton).
 */

import { CARTON_SURCHARGE_LABELS } from "@/constants/labels-quote-pricing";
import { DISTANCE_FEE_STATUS } from "@/constants/statuses";
import { formatMoney } from "@/lib/format/money";
import { formatNumber } from "@/lib/format/number";

import type {
  DistanceBandOption,
  DistanceShippingFee,
  QuoteFee,
  QuoteShippingBudget,
  ShippingFeeDetail,
} from "./types";

/** Statuses with no road distance, where Sales may price by a band chosen by hand (BE `Budget.distanceBandCode`). */
const NO_ROAD_KM = new Set<string>([
  DISTANCE_FEE_STATUS.NO_ORIGIN,
  DISTANCE_FEE_STATUS.NO_DESTINATION,
  DISTANCE_FEE_STATUS.UNAVAILABLE,
  DISTANCE_FEE_STATUS.BAND_BY_HAND,
]);

/**
 * Whether the band picker is offered: ONLY when there is no road km (flow audit round 2 BE #6 — a hand band must not
 * override a real road distance). Kept while a band chosen by hand prices the run, so Sales can change it.
 * ASSUMPTION: UNAVAILABLE (the map service did not answer) is "no road km" too — BE lists it with NO_ORIGIN /
 * NO_DESTINATION as a status that takes `distanceBandCode`.
 */
export function offersBandPicker(fee: Pick<DistanceShippingFee, "status" | "km"> | null): boolean {
  return !!fee && fee.km == null && NO_ROAD_KM.has(fee.status);
}

/** The bands Sales may pick by hand (BE `choosableByHand`; the open band needs the km — 400 `openBandByHand`). */
export function handBands(fee: Pick<DistanceShippingFee, "bands"> | null): DistanceBandOption[] {
  return (fee?.bands ?? []).filter((band) => band.choosableByHand);
}

/** Pricing round 2 item 5: the run left SKUs without carton measures — nothing priced, the send waits for them. */
export function isIncomplete(
  fee: Pick<DistanceShippingFee, "status" | "unmeasuredSkus"> | null,
): boolean {
  return !!fee && (fee.status === DISTANCE_FEE_STATUS.INCOMPLETE || fee.unmeasuredSkus.length > 0);
}

/**
 * The per-carton shipping surcharge suggestion of a SKU — from the shipping fee by DISTANCE only (owner decision, flow
 * audit round 2 B3: the vehicle budget is for profit / loss, never the suggestion). `null`: no suggestion.
 */
export function distanceSuggestion(fee: DistanceShippingFee | null, sku: string): number | null {
  if (!fee) return null;
  return fee.suggestedSurchargePerCarton[sku.trim().toUpperCase()] ?? null;
}

/**
 * The suggestion "Dùng gợi ý" types for a SKU (pricing round 2 item 4): the line's `suggestedSurchargePerCarton` — now
 * the distance fee's share — else the distance part's map (an answer from before the line field moved). Never
 * `budgetSurchargePerCarton`, the vehicle budget's share (profit / loss only).
 */
export function lineSuggestion(
  budget: Pick<QuoteShippingBudget, "lines" | "distanceShippingFee"> | null,
  sku: string,
): number | null {
  if (!budget) return null;
  const key = sku.trim().toUpperCase();
  const line = budget.lines.find((item) => item.sku.trim().toUpperCase() === key);
  return line?.suggestedSurchargePerCarton ?? distanceSuggestion(budget.distanceShippingFee, key);
}

/** "1.500 ₫/thùng × 20 thùng · Đơn ít thùng" for a CARTON_SURCHARGE fee line, or `null` for any other fee. */
export function cartonSurchargeText(
  fee: Pick<QuoteFee, "kind" | "cartonSurchargePerCarton" | "cartons" | "reason">,
): string | null {
  if (fee.kind !== "CARTON_SURCHARGE") return null;
  const perCarton =
    fee.cartonSurchargePerCarton != null ? formatMoney(fee.cartonSurchargePerCarton, "VND") : "—";
  const cartons = fee.cartons != null ? formatNumber(fee.cartons) : "—";
  return CARTON_SURCHARGE_LABELS.feeDetail(perCarton, cartons, fee.reason);
}

/** The surcharge of a form line, `perCarton × cartons`, or `null` when either is not a whole number yet. */
export function cartonSurchargeAmount(perCarton: string | undefined, cartons: string | undefined) {
  const per = /^\d+$/.test(perCarton ?? "") ? Number(perCarton) : null;
  const count = /^\d+$/.test(cartons ?? "") ? Number(cartons) : null;
  return per !== null && count !== null && per > 0 ? per * count : null;
}

/** The SHIPPING_FEE on the quote differs from the fee by distance (Sales set other surcharges, 14 BR-20). */
export function shippingFeeDiffers(detail: Pick<ShippingFeeDetail, "distanceFee" | "shippingFee">) {
  return (
    detail.distanceFee != null &&
    detail.shippingFee != null &&
    detail.distanceFee !== detail.shippingFee
  );
}
