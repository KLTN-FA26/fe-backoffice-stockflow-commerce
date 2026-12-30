import { DOCUMENT_LABELS } from "./labels-document";

/**
 * Words of the quote as one business paper, shared by the page that edits it and the page that reads it: the same facts,
 * the same columns and the same order on both, as on the PDF the customer gets.
 */
export const QUOTE_DOCUMENT_LABELS = {
  ...DOCUMENT_LABELS,
  sheet: "Tờ báo giá",
  profile: "Hồ sơ báo giá",
  quote: {
    title: "Báo giá",
    createdAt: "Ngày lập",
    validUntil: "Hiệu lực đến",
    expired: "Hết hiệu lực",
  },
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
  /** The order made from the quote, in the strip under the header. */
  converted: {
    made: "Đã tạo đơn",
    totalNow: (amount: string) => `Tổng đơn hiện là ${amount}.`,
    contractNext: "Bước tiếp theo: lập và ký hợp đồng.",
    cancelled: "Đơn đã huỷ.",
    openOrder: "Mở đơn",
    contract: "Hợp đồng",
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
