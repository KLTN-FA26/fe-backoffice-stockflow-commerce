/**
 * Words of the quote pricing added by the pricing plan 2026-12-03 (§2 shipping fee by distance band × m³, §3 plate fee
 * with its own VAT rate, §4 surcharge per carton): the distance panel of the quote form, the fee as sent on the quote
 * detail, the per-line carton surcharge and the plate fee's default.
 */

import { QUOTE_FEE_LABELS } from "./statuses";

import type { DistanceFeeStatus } from "./statuses";

/** Fee kinds as read (tolerant): a kind the screen does not know yet is "UNKNOWN". */
export const QUOTE_FEE_KIND_LABELS = { ...QUOTE_FEE_LABELS, UNKNOWN: "Phí khác" } as const;

/** Pricing plan §4 (BE `QuoteRequests.Line`): surcharge per carton, whole VND 1..10 000 000; reason ≤ 200 characters. */
export const CARTON_SURCHARGE_MAX = 10_000_000;
export const CARTON_SURCHARGE_REASON_MAX = 200;

/** Pricing plan §3 (BE `QuoteRequests.Fee.taxRate`): 0 up to (not including) 100, two decimals. */
export const PLATE_FEE_TAX_RATE_LIMIT = 100;

export const DISTANCE_FEE_LABELS = {
  title: "Phí vận chuyển theo khoảng cách",
  km: "Khoảng cách đường bộ",
  kmValue: (km: string) => `${km} km`,
  band: "Mốc",
  bandByHand: "chọn bằng tay",
  total: "Phí vận chuyển theo khoảng cách (chưa VAT)",
  columns: {
    batch: "Đợt",
    volume: "m³",
    drop: "Phí điểm giao",
    volumeFee: "Phí thể tích",
    extraKm: "Phí km vượt",
    minimum: "Tối thiểu",
    fee: "Phí tính",
    charged: "Thu khách",
  },
  batch: (no: number) => `Đợt ${no}`,
  minimumApplied: "Áp mức tối thiểu",
  /** Ghi chú 1–3 chữ (luật UI 04/12); thiếu kích thước thùng thì `UnmeasuredSkusNotice` nêu SKU. */
  statuses: {
    ROAD: "Theo đường bộ",
    BAND_BY_HAND: "Mốc chọn tay",
    NO_ORIGIN: "Kho chưa có điểm",
    NO_DESTINATION: "Địa chỉ chưa ghim",
    UNAVAILABLE: "Chưa có km",
    NOTHING_ESTIMABLE: "Thiếu kích thước thùng",
    INCOMPLETE: "Thiếu kích thước thùng",
    UNKNOWN: "Chưa tính được",
  } satisfies Record<DistanceFeeStatus | "UNKNOWN", string>,
  /** Nút đi kèm nhãn "Địa chỉ chưa ghim" trên form báo giá. */
  reselectAddress: "Chọn lại địa chỉ",
  unmeasured: (skus: string) => `Thiếu kích thước thùng: ${skus}`,
  unmeasuredOpen: (sku: string) => `Mở ${sku}`,
  bandPicker: "Chọn mốc khoảng cách",
  bandOption: (code: string, from: string, to: string | null) =>
    to === null ? `${code}: từ ${from} km trở lên` : `${code}: ${from}–${to} km`,
  noHandBand: "Không có mốc chọn tay",
  internalBudget: "Ngân sách xe (nội bộ)",
} as const;

/** The SHIPPING_FEE as sent on the quote detail (`QuoteResponse.shippingFeeDetail`, pricing plan §2 Q3). */
export const SHIPPING_FEE_DETAIL_LABELS = {
  title: "Phí vận chuyển theo khoảng cách",
  sent: (revision: number) => `Như đã gửi khách ở bản ${revision}`,
  draft: "Bản nháp",
  charged: "Phí vận chuyển trên báo giá",
  computed: (at: string) => `Tính lúc ${at}`,
  differs: "Đã chỉnh",
  rounding: "Chênh do làm tròn cước / thùng lên",
} as const;

/** Pricing plan §4: the surcharge per carton of a line, which the customer reads with its reason. */
export const CARTON_SURCHARGE_LABELS = {
  title: "Phụ phí đơn ít thùng",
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
  /** "1.500 đ/thùng × 20 thùng · Đơn ít thùng" — a CARTON_SURCHARGE fee line, read only. */
  feeDetail: (perCarton: string, cartons: string, reason: string | null) =>
    `${perCarton}/thùng × ${cartons} thùng${reason ? ` · ${reason}` : ""}`,
} as const;

/** Pricing plan §3: the plate fee's own VAT rate and its default from the plate-fee table. */
export const PLATE_FEE_LABELS = {
  taxRate: "VAT phí khuôn (%)",
  taxRateOf: (sku: string) => `VAT phí khuôn ${sku} (%)`,
  taxRateInvalid: "VAT từ 0 đến dưới 100, tối đa hai chữ số thập phân.",
  taxRateHint: "Không bắt buộc",
  defaultOf: (amount: string | null, rate: string) =>
    amount === null ? `Chưa có mức · VAT ${rate}` : `Gợi ý ${amount} · VAT ${rate}`,
} as const;
