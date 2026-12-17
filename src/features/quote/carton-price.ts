/**
 * Giá một thùng (F3, chủ dự án chốt 03/12/2026, phương án B): Sale nhập giá một thùng; BE quy ra giá một cái để lưu (một
 * bậc, từ số thùng của dòng). Giá một cái phải là số VND nguyên (`ck_quote_price_tier_price`), nên giá thùng phải chia
 * hết cho số cái / thùng; không chia hết thì gợi ý hai giá gần nhất chia hết. Thuần — chỉ để xem trước, BE kiểm lại.
 */

import { PRICE_CHECK_NOT_READY_VERDICTS } from "@/constants/quote-costing";

import { tierPrice } from "./selectors";

import type { LinePriceVerdict } from "./selectors";
import type { QuoteTier } from "./types";

/** One line as the price check sends it; `cartonPrice` null = unpriced (the BE measures the suggestion). */
export interface PriceCheckFormLine {
  sku: string;
  cartons: number;
  cartonPrice: number | null;
}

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

/**
 * The form's verdict of a line from the BE's (ADR-0021, `QuoteFloorCheck`): within the band, or not priced yet but with a
 * cost (the BE prices it at the suggestion) → ok; below the floor → needs the Sales Manager; no band (no cost, cost
 * expired, below the lowest break) → "noPrice" (the send is refused, 409 QUOTE_PRICING_NOT_READY); else unknown.
 */
export function verdictOfCheck(verdict: string): LinePriceVerdict {
  if (verdict === "AT_OR_ABOVE_SUGGESTED" || verdict === "DISCRETION" || verdict === "NOT_PRICED")
    return "ok";
  if (verdict === "BELOW_FLOOR") return "needsApproval";
  return PRICE_CHECK_NOT_READY_VERDICTS.some((item) => item === verdict) ? "noPrice" : "unknown";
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
 * A form line as the price check sends it: whole cartons ≥ 1 and the carton price typed (null when empty — the BE then
 * measures the suggestion). null when the cartons are not a whole number yet.
 */
export function formLinePrice(sku: string, line: FormLinePrice): PriceCheckFormLine | null {
  const cartons = whole(line.cartons);
  if (cartons === null || cartons < 1) return null;
  const price = whole(line.cartonPrice);
  return { sku, cartons, cartonPrice: price !== null && price > 0 ? price : null };
}

/**
 * Tiền hàng xem trước của một dòng: thùng × giá thùng (F3); dòng cũ: thùng × cái / thùng × đơn giá theo bậc. null khi chưa
 * tính được (thiếu giá, dưới bậc đầu, chưa biết cái / thùng).
 */
export function formLineAmount(
  line: FormLinePrice,
  unitsPerCarton: number | null | undefined,
): number | null {
  const cartons = whole(line.cartons);
  if (cartons === null || cartons < 1) return null;
  const price = whole(line.cartonPrice);
  if (price !== null && price > 0) return cartons * price;
  const unit = tierPrice(legacyTiersOf(line), cartons);
  return unit === null || !unitsPerCarton ? null : cartons * unitsPerCarton * unit;
}
