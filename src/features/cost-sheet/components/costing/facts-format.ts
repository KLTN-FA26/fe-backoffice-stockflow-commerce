/** Formatting of the costing facts (pure): volumes in m³ to 3 decimals, weights in kg to 2, a dash when unknown. */

import { COSTING_LABELS } from "@/constants/labels-cost-pricing";
import { formatDecimal, formatNumber } from "@/lib/format";

import type { CostingFactsLine } from "../../types";

const F = COSTING_LABELS.facts;
const I = COSTING_LABELS.line;
export const DASH = "—";

export const volumeText = (m3: number | null | undefined) =>
  m3 == null ? DASH : F.volume(formatDecimal(m3, 3));
export const weightText = (kg: number | null | undefined) =>
  kg == null ? DASH : F.weight(formatDecimal(kg, 2));

/** "500 × 300 × 400" (length × width × height, mm). */
export const cartonSizeText = (c: NonNullable<CostingFactsLine["carton"]>) =>
  [c.lengthMm, c.widthMm, c.heightMm].map(formatNumber).join(" × ");

/** "Pantone 485 C (pha), #FFFFFF (trắng)": name, else ref, else hex; with what makes the ink cost more. */
export function inksText(inks: CostingFactsLine["inks"]): string {
  if (inks.length === 0) return DASH;
  return inks
    .map((ink) => {
      const tags = [ink.white && I.white, ink.spot && I.spot, ink.special && I.special].filter(
        Boolean,
      );
      const name = ink.name ?? ink.ref ?? ink.hex;
      return tags.length > 0 ? `${name} (${tags.join(", ")})` : name;
    })
    .join(", ");
}

/** "Đợt 1: 40 · Đợt 2: 60". */
export const batchCartonsText = (cartons: readonly number[]) =>
  cartons.map((n, i) => `${COSTING_LABELS.batch.label(i + 1)}: ${formatNumber(n)}`).join(" · ");
