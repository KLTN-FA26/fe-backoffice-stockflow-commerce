/**
 * Words of the quote as one business paper, shared by the page that edits it and the page that reads it: the same facts,
 * the same columns and the same order on both, as on the PDF the customer gets.
 */
export const QUOTE_DOCUMENT_LABELS = {
  sheet: "Tờ báo giá",
  profile: "Hồ sơ báo giá",
  customer: {
    title: "Khách hàng",
    taxCode: "Mã số thuế",
    code: "Mã khách hàng",
  },
  delivery: {
    title: "Giao hàng",
    recipient: "Người nhận",
  },
  quote: {
    title: "Báo giá",
    createdAt: "Ngày lập",
    validUntil: "Hiệu lực đến",
    expired: "Hết hiệu lực",
  },
  columns: {
    no: "#",
    item: "Hàng hoá, phí",
    quantity: "Số lượng",
    price: "Đơn giá",
    tax: "Thuế",
    amount: "Thành tiền",
  },
  cartons: (count: string) => `${count} thùng`,
  units: (count: string) => `${count} cái`,
  packing: (count: string) => `${count} cái/thùng`,
  /** A fee charged once: its quantity, as on the PDF. */
  once: "1 khoản",
  /** A SKU whose plates are used again: no plate fee, said in the amount's place. */
  notCharged: "Không thu",
  /** A fee the quote needs whose amount nobody typed yet. */
  notEntered: "Chưa nhập",
  unsellable: (reason: string) => `Không bán được: ${reason}`,
  /** Name of the table for screen readers. */
  lines: (count: number) => `Dòng báo giá (${count})`,
  totals: {
    title: "Tổng báo giá",
    notPriced: "Chưa đủ giá",
    /** Under the grand total once the customer has accepted: the figures are the accepted ones. */
    accepted: "Khách đã chấp nhận",
  },
  surcharge: {
    add: "Thêm phụ phí",
    remove: (lineNo: number) => `Bỏ phụ phí dòng ${lineNo}`,
  },
  removeLine: "Bỏ dòng",
  /**
   * An old quote's own terms (the box is gone, owner 30/12/2026): still printed for the customer, so they stay readable and
   * can be taken off.
   */
  terms: {
    label: "Điều khoản khác, in trên PDF gửi khách",
    remove: "Xoá điều khoản",
  },
} as const;
