/**
 * Words every business paper shares (quote, order, contract): the same columns and the same units under the same names, so
 * the customer's line reads alike on all of them.
 */
export const DOCUMENT_LABELS = {
  customer: {
    title: "Khách hàng",
    taxCode: "Mã số thuế",
    code: "Mã khách hàng",
  },
  delivery: {
    title: "Giao hàng",
    recipient: "Người nhận",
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
  perUnit: (amount: string) => `${amount}/cái`,
  /** A fee charged once: its quantity, as on the PDF. */
  once: "1 khoản",
} as const;
