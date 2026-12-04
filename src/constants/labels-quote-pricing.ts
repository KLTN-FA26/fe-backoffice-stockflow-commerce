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
  hint: "Phí gợi ý cho khách = mốc khoảng cách × m³ của từng đợt. Gợi ý phụ phí / thùng lấy từ phí này.",
  km: "Khoảng cách đường bộ",
  kmValue: (km: string) => `${km} km`,
  band: "Mốc",
  bandByHand: "chọn bằng tay",
  policy: (version: number) => `Bảng phí phiên bản ${version}`,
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
  statuses: {
    ROAD: "Đã tính theo khoảng cách đường bộ.",
    BAND_BY_HAND: "Chưa có khoảng cách đường bộ: tính theo mốc Sale chọn bằng tay.",
    NO_ORIGIN:
      "Kho dự kiến xuất chưa có điểm xuất phát nên chưa có khoảng cách đường bộ — chọn mốc bằng tay, hoặc nhờ quản lý cập nhật điểm kho.",
    NO_DESTINATION:
      "Địa chỉ giao chưa có toạ độ (chưa chọn từ gợi ý bản đồ) nên chưa có khoảng cách đường bộ — chọn mốc bằng tay, hoặc chọn lại địa chỉ từ gợi ý.",
    UNAVAILABLE:
      "Chưa lấy được khoảng cách đường bộ lúc này — thử ước tính lại, hoặc chọn mốc bằng tay.",
    NOTHING_ESTIMABLE:
      "Chưa đo được thể tích thùng của dòng nào (thiếu kích thước thùng) nên chưa tính được phí — nhập phụ phí bằng tay.",
    INCOMPLETE:
      "Chưa tính được phí: còn SKU chưa có kích thước thùng nên không có phí theo khoảng cách và không có gợi ý cước / thùng.",
    UNKNOWN: "Chưa tính được phí theo khoảng cách.",
  } satisfies Record<DistanceFeeStatus | "UNKNOWN", string>,
  unmeasured: (skus: string) => `SKU chưa có kích thước thùng: ${skus}.`,
  unmeasuredWho:
    "Người quản lý sản phẩm (quyền sửa sản phẩm) khai kích thước và khối lượng thùng ở trang biến thể của sản phẩm, mục “Quy cách thùng”. Khai xong, bấm “Ước tính ngân sách” lại.",
  unmeasuredBlocksSend: "Chưa gửi báo giá được khi còn SKU thiếu kích thước thùng.",
  unmeasuredOpen: (sku: string) => `Tìm ${sku} trong danh sách sản phẩm`,
  bandPicker: "Chọn mốc khoảng cách",
  bandPickerHint:
    "Chỉ chọn khi không có khoảng cách đường bộ. Chọn mốc thì ước tính chạy lại theo mốc đó.",
  bandOption: (code: string, from: string, to: string | null) =>
    to === null ? `${code}: từ ${from} km trở lên` : `${code}: ${from}–${to} km`,
  noHandBand:
    "Bảng phí không có mốc nào chọn tay được (mốc cuối tính theo km vượt cần quãng đường thực) — chọn lại địa chỉ giao từ gợi ý bản đồ.",
  internalBudget: "Ngân sách xe (nội bộ — chỉ để tính lãi / lỗ, không dùng làm gợi ý)",
} as const;

/** The SHIPPING_FEE as sent on the quote detail (`QuoteResponse.shippingFeeDetail`, pricing plan §2 Q3). */
export const SHIPPING_FEE_DETAIL_LABELS = {
  title: "Phí vận chuyển theo khoảng cách",
  sent: (revision: number) => `Như đã gửi khách ở bản ${revision}`,
  draft: "Ước tính mới nhất của bản nháp (chưa gửi khách)",
  charged: "Phí vận chuyển trên báo giá",
  computed: (at: string) => `Tính lúc ${at}`,
  differs: "Phí trên báo giá khác phí tính theo khoảng cách (Sale đã chỉnh phụ phí).",
  rounding: "Chênh do làm tròn cước / thùng lên",
  roundingHint:
    "Cước / thùng là phí theo khoảng cách chia theo thể tích rồi làm tròn lên từng thùng, nên phí thu khách không thấp hơn phí tính.",
} as const;

/** Pricing plan §4: the surcharge per carton of a line, which the customer reads with its reason. */
export const CARTON_SURCHARGE_LABELS = {
  title: "Phụ phí đơn ít thùng",
  hint: "Phụ phí thêm cho mỗi thùng, thường vì đơn ít thùng; không phải cước xe. Có phụ phí thì phải ghi lý do — khách đọc lý do này. Để trống cả hai nếu không có.",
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
  reasonRequired: "Có phụ phí thì phải ghi lý do (khách đọc).",
  reasonWithout: "Ghi lý do khi có phụ phí; không có phụ phí thì để trống.",
  reasonMax: (max: number) => `Lý do tối đa ${max} ký tự`,
  /** "1.500 đ/thùng × 20 thùng · Đơn ít thùng" — a CARTON_SURCHARGE fee line, read only. */
  feeDetail: (perCarton: string, cartons: string, reason: string | null) =>
    `${perCarton}/thùng × ${cartons} thùng${reason ? ` · ${reason}` : ""}`,
  derived: "Hệ thống tự lập một dòng phí cho mỗi SKU có phụ phí khi lưu.",
} as const;

/** Pricing plan §3: the plate fee's own VAT rate and its default from the plate-fee table. */
export const PLATE_FEE_LABELS = {
  taxRate: "VAT phí khuôn (%)",
  taxRateOf: (sku: string) => `VAT phí khuôn ${sku} (%)`,
  taxRateInvalid: "VAT từ 0 đến dưới 100, tối đa hai chữ số thập phân.",
  taxRateHint: "Để trống: theo bảng phí khuôn mặc định, không có thì VAT chuẩn.",
  defaultOf: (amount: string | null, rate: string) =>
    amount === null
      ? `Bảng phí khuôn chưa có mức cho SKU này — Sale nhập tiền. VAT gợi ý ${rate}.`
      : `Theo bảng phí khuôn mặc định: ${amount}, VAT ${rate} — Sale có thể sửa.`,
} as const;
