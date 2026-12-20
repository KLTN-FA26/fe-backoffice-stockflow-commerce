/** Chữ của form báo giá và hộp thoại gửi / tạo đơn (docs 14 §4.1). */

export const QUOTE_FORM_LABELS = {
  /** Hậu tố nhãn của ô không bắt buộc (S01-14): ô bắt buộc có dấu * đỏ, ô tuỳ chọn ghi rõ. */
  optional: "(không bắt buộc)",
  /** Kế hoạch 2 bước 5: ô còn trống mà lưu / gửi cần — nhắc 1–3 chữ, không khoá gì. */
  missing: {
    cartons: "Thiếu số thùng",
    /** Lỗi ô số thùng (trống, 0 hay chữ): ngắn, không ký hiệu. */
    cartonsMin: "Số thùng từ 1",
    price: "Thiếu giá",
    /** EditQuote (§6.2): every line carries one carton price. */
    priceRequired: "Nhập giá một thùng",
    field: "Còn thiếu",
  },
  sku: {
    label: "Sản phẩm (SKU riêng)",
    placeholder: "Chọn sản phẩm…",
    search: "Gõ tên sản phẩm hoặc mã SKU…",
    none: "Không có sản phẩm khớp.",
  },
  /** F2 (03/12/2026): a line drawn from the customer's request keeps its SKU (the design the customer fixed). */
  skuLocked: "Theo yêu cầu báo giá của khách",
  /** The short badge of `skuLocked` in the lines table; the full sentence stays for screen readers. */
  skuLockedBadge: "Theo yêu cầu",
  /** The quote lines as one table (GIAO-DIEN §1.2). */
  lines: {
    title: "Dòng hàng",
    caption: "Các dòng báo giá",
    no: "#",
    cartons: "Thùng",
    cartonsOfLine: (lineNo: number) => `Số thùng dòng ${lineNo}`,
    units: "Cái",
    check: "Kiểm giá",
    amount: "Thành tiền",
    remove: (lineNo: number) => `Xoá dòng ${lineNo}`,
    actions: "Thao tác",
    needCustomer: "Chọn khách hàng trước.",
    noSkus: "Khách chưa có SKU riêng.",
  },
  validity: {
    daysLeft: (days: number) => `Còn ${days} ngày`,
  },
  /** `requestedDeliveryDate`: the day the customer wants the goods by (owner 06/12/2026: "Giao trước ngày"). */
  deliverBy: "Giao trước ngày",
  /**
   * `terms`: free text the customer reads on the portal and on the quote PDF, printed after the company's standing
   * terms as "Điều khoản khác" (BE `QuoteDocument`); not copied into the contract.
   */
  terms: {
    label: "Điều khoản khác",
    hint: "Khách thấy, in PDF",
  },
  /** F3 (03/12/2026, option B): Sales type the price of one carton; the BE keeps the unit price. */
  cartonPrice: {
    label: "Giá / thùng",
    unit: "₫/thùng",
    perUnit: (price: string) => `≈ ${price}/cái`,
    invalid: "Giá một thùng là số nguyên VND ≥ 1",
    tooLarge: "Giá quá lớn",
    notDivisible: (unitsPerCarton: string) => `Chưa chia hết cho ${unitsPerCarton} cái/thùng`,
    pick: (price: string) => `Dùng ${price}`,
    belowLegacyTier: (cartons: number) =>
      `Dưới bậc giá cũ từ ${cartons} thùng — nhập giá một thùng`,
    legacy: "Bậc giá cũ",
    legacyHint: "Nhập giá một thùng để thay",
    /** ADR-0021: the suggestion is the price band's suggested price, from the SKU's cost (`POST /quotes/price-check`). */
    fromReference: (price: string) => `Dùng giá đề xuất ${price}`,
    /** The visible text of the suggestion button; `fromReference` stays its accessible name and tooltip. */
    suggest: (price: string) => `Gợi ý ${price}`,
    referenceLoading: "Đang tải giá gợi ý…",
  },
  /** Khung tóm tắt bên phải form báo giá. */
  summary: {
    region: "Tóm tắt báo giá",
    customer: "Khách hàng",
    taxCode: (code: string) => `MST ${code}`,
    customerCode: (code: string) => `Mã KH ${code}`,
    credit: {
      limit: "Hạn mức công nợ",
      exposure: "Dư nợ trả sau giao",
      available: "Còn dùng được",
      noCredit: "Không bán trả sau",
      overdue: (amount: string) =>
        `Có ${amount} quá hạn — hợp đồng ký lúc này sẽ chờ Kế toán duyệt.`,
    },
    checkTitle: "Kiểm tra giá",
    allOk: (ok: number, total: number) => `${ok}/${total} dòng đạt giá`,
    needsApproval: (count: number) => `${count} dòng cần duyệt giá`,
    pending: "Chưa đủ dữ liệu",
    noLines: "Chưa có dòng nào để kiểm tra.",
    verdict: {
      ok: "Đạt",
      needsApproval: "Cần duyệt",
      unknown: "Kiểm khi gửi",
      noPrice: "Chưa có giá",
    },
    noSku: "Chưa chọn sản phẩm",
    saveAndSend: "Lưu và gửi khách",
    saveAndSendForApproval: "Lưu và gửi duyệt giá",
  },
  /** Section titles of the form, in entry order (GIAO-DIEN §1.2). */
  sections: {
    customer: "Khách & giao hàng",
    fees: "Phí",
    terms: "Điều khoản khác",
  },
  /** Totals under the lines table — a preview; the BE figures are final. */
  totals: {
    title: "Tạm tính",
    subtotal: "Tiền hàng",
    fees: "Phí",
    tax: "Thuế",
    total: "Tổng có thuế",
    notPriced: "chưa đủ giá",
    taxOnSave: "tính khi lưu",
  },
  /** Another user saved the quote meanwhile (WF-02 N2): nothing of this form was saved. */
  staleNotice: {
    text: "Báo giá vừa được người khác lưu (bản mới). Thay đổi của bạn chưa được lưu.",
    reload: "Tải lại theo bản mới",
  },
  skuLoad: {
    failed: "Không tải được SKU riêng của khách.",
    retry: "Thử lại",
  },
  nextStep: {
    needPrices: "Còn thiếu giá / phí",
    readyToSend: "Sẵn sàng gửi",
  },
  send: { to: "Gửi cho", validUntil: "Hiệu lực đến hết ngày" },
  convert: {
    defaultAddress: "Địa chỉ mặc định của khách",
    shippingLabel: "Địa chỉ giao hàng",
    billingLabel: "Địa chỉ xuất hoá đơn",
    /** VC-8: the order goes to the address the customer accepted on the quote; Sales do not change it here. */
    fixedNote: "Theo báo giá đã chấp nhận",
    /** VC-8: a quote sent before the delivery address existed — Sales choose the address by hand, no default. */
    legacyRequired: "Chọn địa chỉ giao cho đơn.",
    shippingPlaceholder: "Chọn địa chỉ giao",
    shippingMissing: "Chọn địa chỉ giao cho đơn",
    noShipping: "Khách chưa có địa chỉ giao.",
    loadFailed: "Không tải được sổ địa chỉ.",
    /** Without `customer-addresses:READ` the address book cannot be read, so the address cannot be chosen here. */
    noAccess: "Bạn chưa có quyền xem sổ địa chỉ.",
    billingFallback: "Dùng địa chỉ mặc định",
  },
  /** The facts of the pricing request the quote stands on (HOP-DONG-API 2026-12-18 §6): read only on the form. */
  request: {
    title: "Yêu cầu",
    number: "Yêu cầu xin giá",
    revision: (no: number) => `bản ${no}`,
    address: "Địa chỉ giao",
    batches: "Số đợt giao",
    batchesUnit: "đợt",
    project: "Dự án",
    none: "—",
    fixed: "Theo yêu cầu",
    removedFromBook: "đã xoá khỏi sổ địa chỉ",
  },
  /** The cartons of each line in each batch and the indicative amount of each batch (§6.7: "dự kiến"). */
  batchPlan: {
    title: "Theo đợt giao",
    indicative: "Dự kiến",
    caption: "Số thùng và giá trị dự kiến từng đợt",
    batchHead: "Đợt",
    batch: (n: number) => `Đợt ${n}`,
    line: "Dòng",
    cartons: "Thùng",
    goods: "Tiền hàng",
    surcharge: "Phụ phí",
    plateFees: "Phí khuôn",
    tax: "Thuế",
    total: "Tổng",
    deliveryDate: "Ngày giao",
    onSave: "Tính khi lưu",
  },
  /** The fees card: plate fees and carton surcharges, grouped by SKU. */
  fees: {
    /** The fee table of the form: one group per SKU, its plate fee and its small-order surcharge. */
    table: "Phí theo sản phẩm",
    columns: {
      item: "Khoản phí",
      price: "Đơn giá",
      quantity: "Số lượng",
      vat: "VAT",
      note: "Ghi chú",
      amount: "Thành tiền",
    },
    cartons: (count: string) => `${count} thùng`,
    /** A carton surcharge is taxed at its goods line's rate (BE `CartonSurcharge`). */
    vatOfLine: "Theo hàng",
    plateHint: "0 = miễn phí",
    plateNone: "Không có phí khuôn",
  },
} as const;
