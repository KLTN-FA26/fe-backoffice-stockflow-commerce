/**
 * Words of the contract form, one sheet like the quote's (owner 30/12/2026): the cartons and the date of each delivery
 * batch, the installments, the terms, who signs.
 */
export const CONTRACT_FORM_LABELS = {
  /** Products down, batches across. */
  delivery: {
    caption: "Số thùng và hạn giao của từng đợt",
    item: "Hàng hoá",
    ordered: "Đơn đặt",
    batch: (seq: number) => `Đợt ${seq}`,
    /** The batches of a product added up, on the contract as it is read. */
    sum: "Tổng",
    /** The same against its cartons on the order, while the schedule is being written. */
    against: "So với đơn",
    even: "Đủ",
    short: (cartons: string) => `Thiếu ${cartons} thùng`,
    over: (cartons: string) => `Dư ${cartons} thùng`,
    cartonsOf: (seq: number, sku: string) => `Đợt ${seq} — ${sku} (thùng)`,
    add: "Thêm đợt giao",
    remove: (seq: number) => `Xoá đợt giao ${seq}`,
  },
  payment: {
    caption: "Các đợt thanh toán",
    basis: "Tính theo",
    amount: "Số tiền",
    /** Paid after delivery with no number of days: the customer's own credit term. */
    creditTerm: "Theo hạn tín dụng",
    /** A share of an odd total is not a whole number of đồng: the server settles the rest in the last installment. */
    rounded: (amount: string) => `≈ ${amount}`,
    short: (percent: string) => `Còn thiếu ${percent}`.trimEnd(),
    over: (percent: string) => `Vượt ${percent}`.trimEnd(),
    add: "Thêm đợt thanh toán",
    removeColumn: "Xoá",
    remove: (seq: number) => `Xoá đợt thanh toán ${seq}`,
  },
  signers: {
    name: "Họ tên",
    title: "Chức danh",
    authorization: "Số giấy uỷ quyền",
  },
  explain: (term: string) => `Giải thích: ${term}`,
} as const;

/** The figures among a contract's terms, each under one name with its unit: in the form and when read. */
export const CONTRACT_TERM_FACTS = {
  freeSampleRounds: { label: "In mẫu miễn phí", unit: "lần" },
  returnWindowDays: { label: "Thời hạn khiếu nại", unit: "ngày" },
  penaltyPercent: { label: "Phạt vi phạm", unit: "%" },
  quantityTolerancePercent: { label: "Dung sai số lượng", unit: "%" },
  warrantyMonths: { label: "Bảo hành", unit: "tháng" },
  shortfallChoiceDays: { label: "Hạn chọn hướng giao thiếu", unit: "ngày" },
} as const;

/** A term with its unit: "8%", "7 ngày". */
export function contractTermText(term: keyof typeof CONTRACT_TERM_FACTS, value: number | string) {
  const { unit } = CONTRACT_TERM_FACTS[term];
  return unit === "%" ? `${value}%` : `${value} ${unit}`;
}
