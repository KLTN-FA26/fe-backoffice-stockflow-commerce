/**
 * Money formatting — single source of truth.
 *
 * Replaces per-page `formatUSD`, `formatCompactVND`, etc.
 * Currency always comes from the record's `currency` field (BR-07 module 02).
 */

/**
 * Full precision money format.
 *
 * `currency` is any ISO 4217 code the record carries (BE accepts any 3-letter code, e.g. a
 * PO in EUR). Never silently re-label an amount as VND: an unknown/invalid code falls back
 * to "<amount> <CODE>" so the original currency stays visible.
 */
export function formatMoney(amount: number, currency: string = "VND"): string {
  try {
    return new Intl.NumberFormat(currency === "USD" ? "en-US" : "vi-VN", {
      style: "currency",
      currency,
      // Theo ISO 4217 của chính tiền tệ (VND/JPY 0, USD/EUR 2) — khớp BE `Money`.
      maximumFractionDigits: currencyFractionDigits(currency),
    }).format(amount);
  } catch {
    return `${amount.toLocaleString("vi-VN", { maximumFractionDigits: 2 })} ${currency}`;
  }
}

/**
 * Số chữ số thập phân chuẩn ISO 4217 của tiền tệ (VND 0, USD/CNY/EUR 2). Khớp
 * `java.util.Currency#getDefaultFractionDigits` mà BE `Money` dùng để làm tròn HALF_UP —
 * nhập lẻ hơn mức này thì BE âm thầm làm tròn, tổng FE sẽ lệch tổng BE lưu.
 */
export function currencyFractionDigits(currency: string): number {
  try {
    return (
      new Intl.NumberFormat("en", { style: "currency", currency }).resolvedOptions()
        .maximumFractionDigits ?? 2
    );
  } catch {
    return 2;
  }
}

/** `amount` có không quá số chữ số thập phân của `currency` (VND: số nguyên). */
export function fitsCurrencyScale(amount: number, currency: string): boolean {
  const factor = 10 ** currencyFractionDigits(currency);
  const scaled = amount * factor;
  return Math.abs(scaled - Math.round(scaled)) < 1e-6;
}

const DECIMAL_TEXT = /^-?\d+(\.\d+)?$/;

/**
 * Số tiền dạng CHUỖI thập phân chính xác (BE `BigDecimal`, vd giá mua tham khảo của SKU). `Intl`
 * định dạng thẳng chuỗi số — không qua số thực — và giữ đúng mọi chữ số lẻ có trong chuỗi (tối đa
 * `maxFractionDigits`), không làm tròn về số lẻ ISO của tiền tệ như `formatMoney`: BE cho giá tham
 * khảo 2 chữ số lẻ với mọi tiền tệ, kể cả VND. Tiền tệ lạ → "<số> <MÃ>" như `formatMoney`.
 */
export function formatDecimalMoney(
  amount: string,
  currency: string,
  maxFractionDigits = 2,
): string {
  if (!DECIMAL_TEXT.test(amount)) return `${amount} ${currency}`;
  // Đã kiểm dạng số thập phân ở trên — đúng kiểu chuỗi số của `Intl.NumberFormat.format`
  const value = amount as `${number}`;
  try {
    return new Intl.NumberFormat(currency === "USD" ? "en-US" : "vi-VN", {
      style: "currency",
      currency,
      minimumFractionDigits: 0,
      maximumFractionDigits: maxFractionDigits,
    }).format(value);
  } catch {
    const plain = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: maxFractionDigits });
    return `${plain.format(value)} ${currency}`;
  }
}

/** Short form of an amount in any currency: VND as `formatMoneyShort` ("1,2 tỷ", "345 triệu"), others in full. */
export function formatCompact(amount: number, currency: string = "VND"): string {
  return currency === "VND" ? formatMoneyShort(amount) : formatMoney(amount, currency);
}

/**
 * Two VND amounts in shorthand, "210 tr / 1,5 tỷ" (credit used / credit limit, accounting plan 2.2): the column is
 * money already, so no sign. Under a million an amount stays whole ("850.000"); a currency other than VND keeps full
 * precision and its sign on both sides.
 */
export function formatCompactPair(first: number, second: number, currency: string = "VND"): string {
  if (currency !== "VND")
    return `${formatMoney(first, currency)} / ${formatMoney(second, currency)}`;
  const short = (amount: number) => {
    if (Math.abs(amount) >= 1_000_000_000)
      return `${(amount / 1_000_000_000).toLocaleString("vi-VN", { maximumFractionDigits: 1 })} tỷ`;
    if (Math.abs(amount) >= 1_000_000)
      return `${(amount / 1_000_000).toLocaleString("vi-VN", { maximumFractionDigits: 1 })} tr`;
    return amount.toLocaleString("vi-VN", { maximumFractionDigits: 0 });
  };
  return `${short(first)} / ${short(second)}`;
}

/** VND shorthand (backwards compat). */
export function formatVND(amount: number): string {
  return formatMoney(amount, "VND");
}

const MILLION = 1_000_000;
const BILLION = 1_000_000_000;
const SHORT_UNIT = { million: "triệu", billion: "tỷ" } as const;
/** Số chữ số thập phân của dạng rút gọn: "263,1 triệu" (1) và "1,25 tỷ" (2). */
const SHORT_DIGITS = { million: 1, billion: 2 } as const;

const shortNumber = (value: number, digits: number) =>
  new Intl.NumberFormat("vi-VN", { maximumFractionDigits: digits }).format(value);

/**
 * Tiền VND rút gọn cho ô số liệu (KPI tile): "263,1 triệu", "1,25 tỷ" — luôn viết đủ chữ "triệu" / "tỷ", không viết tắt
 * "tr". Số đầy đủ (`formatMoney`) đi kèm bên dưới ô. Dưới 1 triệu không rút gọn (rút gọn sẽ mất số: 40.000 ₫ → "0 triệu"):
 * trả đúng dạng đầy đủ. Số âm giữ dấu trừ; 0 → "0 ₫". Làm tròn theo số đã hiển thị: 999,95 triệu lên "1 tỷ" thay vì
 * "1.000 triệu".
 */
export function formatMoneyShort(amount: number): string {
  const abs = Math.abs(amount);
  if (abs < MILLION) return formatMoney(amount, "VND");
  const sign = amount < 0 ? "-" : "";
  const inMillions = Number((abs / MILLION).toFixed(SHORT_DIGITS.million));
  if (abs >= BILLION || inMillions >= BILLION / MILLION) {
    return `${sign}${shortNumber(abs / BILLION, SHORT_DIGITS.billion)} ${SHORT_UNIT.billion}`;
  }
  return `${sign}${shortNumber(inMillions, SHORT_DIGITS.million)} ${SHORT_UNIT.million}`;
}

/** Dạng rút gọn có khác dạng đầy đủ không (dưới 1 triệu thì hai dạng trùng nhau — ô không lặp lại dòng đầy đủ). */
export function hasShortForm(amount: number): boolean {
  return Math.abs(amount) >= MILLION;
}

/**
 * Số trên trục / chú thích của biểu đồ tiền: tính bằng triệu đồng, đơn vị ghi MỘT lần ở tiêu đề biểu đồ ("Đơn vị:
 * triệu đồng") — số không kèm đơn vị. 1 chữ số thập phân khi dưới 10 triệu, còn lại làm tròn đơn vị.
 */
export function formatMillions(amount: number): string {
  const inMillions = amount / MILLION;
  return shortNumber(inMillions, Math.abs(inMillions) < 10 ? 1 : 0);
}

export interface MoneyDisplay {
  /** "263,1 triệu" */
  readonly short: string;
  /** The full figure beneath the short one; null when both read the same (under a million). */
  readonly fullBelow: string | null;
}

/** A figure tile: the short form big, the full figure small beneath it when the short one says less. */
export function moneyDisplay(
  amount: number,
  full: string = formatMoney(amount, "VND"),
): MoneyDisplay {
  return { short: formatMoneyShort(amount), fullBelow: hasShortForm(amount) ? full : null };
}
