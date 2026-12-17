/**
 * Giá một thùng (F3, chủ dự án chốt 03/12/2026, phương án B): Sale nhập giá một thùng; BE quy ra giá một cái để lưu (một
 * bậc, từ số thùng của dòng). Giá một cái phải là số VND nguyên (`ck_quote_price_tier_price`), nên giá thùng phải chia
 * hết cho số cái / thùng; không chia hết thì gợi ý hai giá gần nhất chia hết. Thuần — chỉ để xem trước, BE kiểm lại.
 */

import { PRICE_CHECK_NOT_READY_VERDICTS } from "@/constants/quote-costing";

import { tierPrice } from "./selectors";

import type { LinePriceVerdict } from "./selectors";
import type { PriceCheckLineRequest, PriceCheckTierResponse, QuoteTier } from "./types";

/** One line as the price check sends it (BE `PriceCheckRequests.LineRequest`). */
export type PriceCheckFormLine = PriceCheckLineRequest;

/** Giá một cái của giá một thùng (có thể lẻ khi chưa chia hết); null khi chưa biết cái / thùng. */
export function unitPriceOfCarton(
  cartonPrice: number,
  unitsPerCarton: number | null | undefined,
): number | null {
  return unitsPerCarton && unitsPerCarton > 0 && cartonPrice > 0
    ? cartonPrice / unitsPerCarton
    : null;
}

export interface DivisiblePrices {
  /** Giá chia hết ngay dưới; null khi giá dưới một bội (0 đ không phải giá). */
  lower: number | null;
  upper: number;
}

/** Hai giá thùng gần nhất chia hết cho số cái / thùng; null khi giá đã chia hết hoặc chưa biết cái / thùng. */
export function divisibleCartonPrices(
  cartonPrice: number,
  unitsPerCarton: number | null | undefined,
): DivisiblePrices | null {
  if (!unitsPerCarton || unitsPerCarton <= 1 || !Number.isInteger(cartonPrice) || cartonPrice <= 0)
    return null;
  const rest = cartonPrice % unitsPerCarton;
  if (rest === 0) return null;
  const lower = cartonPrice - rest;
  return { lower: lower > 0 ? lower : null, upper: lower + unitsPerCarton };
}

const NOT_READY: readonly string[] = PRICE_CHECK_NOT_READY_VERDICTS;

/** BE `QuoteFloorCheck.Verdict.notReady`: no band to price the break from — the send answers 409. */
export const isNotReadyVerdict = (verdict: string) => NOT_READY.includes(verdict);

/**
 * The form's verdict of one break from the BE's (ADR-0021, `QuoteFloorCheck`, as Sales read it): within the band, or not
 * priced yet but with a cost (the BE saves the suggestion) → ok; below the floor → needs the Sales Manager; no band → no
 * price (the send is refused, 409 QUOTE_PRICING_NOT_READY); a verdict this screen does not know → unknown.
 */
export function verdictOfCheck(verdict: string): LinePriceVerdict {
  if (verdict === "AT_OR_ABOVE_SUGGESTED" || verdict === "DISCRETION" || verdict === "NOT_PRICED")
    return "ok";
  if (verdict === "BELOW_FLOOR") return "needsApproval";
  return isNotReadyVerdict(verdict) ? "noPrice" : "unknown";
}

const RANK: Record<LinePriceVerdict, number> = { needsApproval: 0, noPrice: 1, unknown: 2, ok: 3 };

/** A line's verdict is its worst break's: below the floor first, then no cost, then unknown. */
export function lineVerdictOf(tiers: readonly Pick<PriceCheckTierResponse, "verdict">[]) {
  return tiers
    .map((tier) => verdictOfCheck(tier.verdict))
    .reduce<LinePriceVerdict>((worst, next) => (RANK[next] < RANK[worst] ? next : worst), "ok");
}

/** Một dòng của form như form giữ (chuỗi ô nhập). */
interface FormLinePrice {
  cartons?: string;
  cartonPrice?: string;
  tiers?: readonly { minQuantity?: string; unitPrice?: string }[];
}

const whole = (text: string | undefined): number | null =>
  text && /^\d+$/.test(text.trim()) ? Number(text) : null;

/** Bậc giá cũ của dòng (chuỗi ô nhập) → số; bỏ bậc chưa hợp lệ. */
export function legacyTiersOf(line: FormLinePrice): QuoteTier[] {
  return (line.tiers ?? [])
    .map((tier) => ({
      minQuantity: whole(tier.minQuantity) ?? 0,
      unitPrice: whole(tier.unitPrice) ?? 0,
    }))
    .filter((tier) => tier.minQuantity > 0 && tier.unitPrice > 0);
}

/**
 * A form line as the price check sends it, exactly as the save would price it (`toQuoteBody`): the carton price typed →
 * one break at the line's cartons; none typed but the line's old tiers (kept by the save) → those breaks at their carton
 * price (unit × units per carton); none at all → one unpriced break, which the BE reads for its suggestion. null while
 * the cartons are not a whole number ≥ 1.
 */
export function formLinePrice(
  sku: string,
  line: FormLinePrice,
  unitsPerCarton?: number | null,
): PriceCheckFormLine | null {
  const cartons = whole(line.cartons);
  if (cartons === null || cartons < 1) return null;
  const price = whole(line.cartonPrice);
  if (price !== null && price > 0) return { sku, cartons, cartonPrice: price };
  const legacy = legacyTiersOf(line);
  if (legacy.length > 0 && unitsPerCarton)
    return {
      sku,
      cartons,
      cartonPrice: null,
      tiers: legacy.map((tier) => ({
        cartons: tier.minQuantity,
        cartonPrice: tier.unitPrice * unitsPerCarton,
      })),
    };
  return { sku, cartons, cartonPrice: null };
}

/**
 * Tiền hàng xem trước của một dòng: thùng × giá thùng (F3); dòng cũ: thùng × cái / thùng × đơn giá theo bậc; ô giá trống
 * mà BE có giá đề xuất (`suggestedCartonPrice`) thì thùng × giá đó — đúng số BE lưu (`QuoteService.suggestedTiers`).
 * null khi chưa tính được.
 */
export function formLineAmount(
  line: FormLinePrice,
  unitsPerCarton: number | null | undefined,
  suggestedCartonPrice: number | null = null,
): number | null {
  const cartons = whole(line.cartons);
  if (cartons === null || cartons < 1) return null;
  const price = whole(line.cartonPrice);
  if (price !== null && price > 0) return cartons * price;
  const legacy = legacyTiersOf(line);
  if (legacy.length > 0) {
    const unit = tierPrice(legacy, cartons);
    return unit === null || !unitsPerCarton ? null : cartons * unitsPerCarton * unit;
  }
  return suggestedCartonPrice !== null ? cartons * suggestedCartonPrice : null;
}
