/**
 * Words of the quote pricing (pricing plan 2026-12-03 §3 plate fee with its own VAT rate, §4 surcharge per carton). The
 * shipping fee is gone from the quote (owner 18/12/2026): the price per carton includes delivery.
 */

import { QUOTE_FEE_LABELS } from "./statuses";

/**
 * Fee kinds as read (tolerant): a kind the screen does not know yet is "UNKNOWN". CARTON_SURCHARGE reads "Phụ phí"
 * (owner 18/12/2026, was "Phụ phí đơn ít thùng"); SHIPPING_FEE stays only for a historic quote's fee line, read only.
 */
export const QUOTE_FEE_KIND_LABELS = {
  ...QUOTE_FEE_LABELS,
  CARTON_SURCHARGE: "Phụ phí",
  UNKNOWN: "Phí khác",
} as const;

/** Pricing plan §4 (BE `QuoteRequests.Line`): surcharge per carton, whole VND 1..10 000 000; reason ≤ 200 characters. */
export const CARTON_SURCHARGE_MAX = 10_000_000;
export const CARTON_SURCHARGE_REASON_MAX = 200;

/** Pricing plan §3 (BE `QuoteRequests.Fee.taxRate`): 0 up to (not including) 100, two decimals. */
export const PLATE_FEE_TAX_RATE_LIMIT = 100;

/** Pricing plan §4: the surcharge per carton of a line, which the customer reads with its reason. */
export const CARTON_SURCHARGE_LABELS = {
  title: "Phụ phí",
  columns: {
    line: "Dòng",
    cartons: "Thùng",
    perCarton: "Phụ phí / thùng",
    reason: "Lý do",
    amount: "Thành tiền",
  },
  perCartonLabel: (lineNo: number) => `Phụ phí / thùng dòng ${lineNo}`,
  reasonLabel: (lineNo: number) => `Lý do phụ phí dòng ${lineNo}`,
  invalid: (max: string) => `Phụ phí là số nguyên VND từ 1 đến ${max} đ / thùng`,
  reasonRequired: "Ghi lý do phụ phí",
  reasonWithout: "Ghi lý do khi có phụ phí; không có phụ phí thì để trống.",
  reasonMax: (max: number) => `Lý do tối đa ${max} ký tự`,
  /** "1.500 đ/thùng × 20 thùng · <reason>" — a CARTON_SURCHARGE fee line, read only. */
  feeDetail: (perCarton: string, cartons: string, reason: string | null) =>
    `${perCarton}/thùng × ${cartons} thùng${reason ? ` · ${reason}` : ""}`,
} as const;

/** Pricing plan §3: the plate fee's own VAT rate (the default plate-fee table is gone, BE V20270420002110). */
export const PLATE_FEE_LABELS = {
  taxRate: "VAT phí khuôn (%)",
  taxRateOf: (sku: string) => `VAT phí khuôn ${sku} (%)`,
  taxRateInvalid: "VAT từ 0 đến dưới 100, tối đa hai chữ số thập phân.",
  taxRateHint: "Không bắt buộc",
} as const;
