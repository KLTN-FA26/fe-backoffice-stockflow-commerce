/**
 * Giá một thùng (F3, chủ dự án chốt 03/12/2026, phương án B): Sale nhập giá một thùng; BE quy ra giá một cái để lưu (một
 * bậc, từ số thùng của dòng). Giá một cái phải là số VND nguyên (`ck_quote_price_tier_price`), nên giá thùng phải chia
 * hết cho số cái / thùng; không chia hết thì gợi ý hai giá gần nhất chia hết. Thuần — chỉ để xem trước, BE kiểm lại.
 */

import { linePriceVerdict, tierPrice } from "./selectors";

import type { LinePriceVerdict, PriceReferences } from "./selectors";
import type { QuoteTier } from "./types";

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
 * Giá một thùng theo giá tham chiếu ở đúng số thùng của dòng (F6: tham chiếu giữ bậc) — cho nút "Dùng giá gợi ý". null khi
 * chưa biết cái / thùng hoặc số thùng dưới bậc đầu của tham chiếu (không có giá ở số thùng đó).
 */
export function referenceCartonPrice(
  tiers: readonly QuoteTier[],
  cartons: number,
  unitsPerCarton: number | null | undefined,
): number | null {
  if (!unitsPerCarton) return null;
  const unit = tierPrice(tiers, cartons);
  return unit === null ? null : Math.round(unit * unitsPerCarton);
}

/**
 * Kiểm giá xem trước của một dòng giá thùng (14 BR-10, F6): đọc như một bậc bắt đầu từ chính số thùng của dòng, so với
 * giá tham chiếu ở số thùng đó (BE `QuotePriceCheck`). Chưa biết cái / thùng hoặc số thùng thì "kiểm khi gửi".
 */
export function cartonPriceVerdict(
  cartonPrice: number,
  cartons: number,
  unitsPerCarton: number | null | undefined,
  references: PriceReferences,
  thresholdPercent: number,
): LinePriceVerdict {
  const unitPrice = unitPriceOfCarton(cartonPrice, unitsPerCarton);
  if (unitPrice === null || !Number.isInteger(cartons) || cartons < 1) return "unknown";
  return linePriceVerdict([{ minQuantity: cartons, unitPrice }], references, thresholdPercent);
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
 * Kiểm giá xem trước của một dòng trên form: giá một thùng (F3), không có thì bậc giá cũ của dòng; chưa có giá nào thì
 * "chưa có giá".
 */
export function formLineVerdict(
  line: FormLinePrice,
  unitsPerCarton: number | null | undefined,
  references: PriceReferences,
  thresholdPercent: number,
): LinePriceVerdict {
  const price = whole(line.cartonPrice);
  if (price !== null && price > 0)
    return cartonPriceVerdict(
      price,
      whole(line.cartons) ?? 0,
      unitsPerCarton,
      references,
      thresholdPercent,
    );
  const tiers = legacyTiersOf(line);
  return tiers.length ? linePriceVerdict(tiers, references, thresholdPercent) : "noPrice";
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
