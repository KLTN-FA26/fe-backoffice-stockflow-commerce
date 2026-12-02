/**
 * Words and bounds of the shipping fee on a quote (VC-1 … VC-5, VC-10; HOP-DONG-API shipping-fee-2026-12-01 §1, §3.3): the
 * per-line surcharges Sales type and the one SHIPPING_FEE line they make. Decision 02/12/2026: the vehicle budget estimate
 * is gone, so is everything that fed it. Everything but the one SHIPPING_FEE line is internal: never on the quote PDF,
 * never shown to the customer.
 */

/** HOP-DONG-API §1.6, O-21: surcharge per carton, whole VND 0..10 000 000 (BE `@DecimalMax("10000000")`). */
export const QUOTE_SHIPPING_SURCHARGE_MAX = 10_000_000;

/** HOP-DONG-API §1.1: planned delivery batches 1..20 (BE `@Max(20)`, `ContractTerms.MAX_ROWS`). */
export const QUOTE_BATCHES_MAX = 20;

export const QUOTE_SHIPPING_LABELS = {
  title: "Phí vận chuyển",
  note: "Nội bộ — khách chỉ thấy một dòng phí vận chuyển.",
} as const;

/** The surcharge table of the quote form (VC-2, 14 BR-20). */
export const QUOTE_SURCHARGE_LABELS = {
  title: "Phụ phí vận chuyển / thùng",
  hint: "Sale nhập phụ phí cho từng dòng, không cần duyệt. Được để 0.",
  columns: {
    line: "Dòng",
    cartons: "Thùng",
    surcharge: "Phụ phí / thùng",
    lineFee: "Thành tiền",
  },
  inputLabel: (lineNo: number) => `Phụ phí vận chuyển / thùng dòng ${lineNo}`,
  invalid: (max: string) => `Phụ phí là số nguyên VND từ 0 đến ${max} đ / thùng`,
  fee: "Phí vận chuyển = Σ phụ phí × thùng",
  missing: (count: number) =>
    `${count} dòng chưa có phụ phí — cần đủ mọi dòng trước khi gửi khách (được để 0).`,
  noFee: "Tổng phụ phí bằng 0: báo giá không có dòng phí vận chuyển.",
} as const;

/**
 * Fallback sentences of the quote refusals added for the shipping fee (HOP-DONG-API §3.1, `messages_vi`): shown when the
 * BE sends no Vietnamese message.
 */
export const QUOTE_FREIGHT_ERROR_MESSAGES = {
  QUOTE_DELIVERY_ADDRESS_REQUIRED: "Chọn địa chỉ giao trước khi gửi báo giá.",
  QUOTE_DELIVERY_ADDRESS_INCOMPLETE:
    "Địa chỉ giao cần có người nhận, số điện thoại và phường / xã.",
  QUOTE_ORIGIN_WAREHOUSE_REQUIRED: "Chọn kho dự kiến xuất trước khi gửi báo giá.",
  QUOTE_ORIGIN_WAREHOUSE_INACTIVE: "Kho đã chọn không còn hoạt động.",
  QUOTE_SHIPPING_FEE_DERIVED:
    "Phí vận chuyển bằng tổng phụ phí theo thùng của các dòng, không nhập tay.",
  QUOTE_SHIPPING_SURCHARGE_MISSING:
    "Mỗi dòng cần phụ phí vận chuyển / thùng (được để 0) trước khi gửi.",
  QUOTE_DELIVERY_ADDRESS_FIXED:
    "Đơn giao tới địa chỉ khách đã chấp nhận trên báo giá; muốn đổi thì đổi địa chỉ sau khi lên đơn.",
  QUOTE_CONVERSION_ADDRESS_REQUIRED:
    "Báo giá này chưa có địa chỉ giao: chọn địa chỉ giao của khách cho đơn.",
} as const;

export const QUOTE_FREIGHT_TOAST_MESSAGES = {
  addressCreated: "Đã thêm địa chỉ vào sổ địa chỉ của khách và chọn cho báo giá.",
} as const;
