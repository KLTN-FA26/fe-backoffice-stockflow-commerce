/**
 * Quote pricing — pure helpers of the carton surcharge ("Phụ phí", pricing plan 2026-12-03 §4).
 */

import { CARTON_SURCHARGE_LABELS } from "@/constants/labels-quote-pricing";
import { formatMoney } from "@/lib/format/money";
import { formatNumber } from "@/lib/format/number";

import type { QuoteFee } from "./types";

/** "1.500 ₫/thùng × 20 thùng · <lý do>" for a CARTON_SURCHARGE fee line, or `null` for any other fee. */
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
