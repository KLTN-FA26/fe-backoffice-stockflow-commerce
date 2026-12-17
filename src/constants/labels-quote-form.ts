/** Chữ của form báo giá và hộp thoại gửi / tạo đơn (docs 14 §4.1). */

import { CUSTOMER_ADDRESS_DIALOG_LABELS } from "./labels-customer-address";

export const QUOTE_FORM_LABELS = {
  /** Hậu tố nhãn của ô không bắt buộc (S01-14): ô bắt buộc có dấu * đỏ, ô tuỳ chọn ghi rõ. */
  optional: "(không bắt buộc)",
  /** Kế hoạch 2 bước 5: ô còn trống mà lưu / gửi cần — nhắc 1–3 chữ, không khoá gì. */
  missing: {
    cartons: "Thiếu số thùng",
    /** Lỗi ô số thùng (trống, 0 hay chữ): ngắn, không ký hiệu. */
    cartonsMin: "Số thùng từ 1",
    price: "Thiếu giá",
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
    unit: "đ/thùng",
    perUnit: (price: string) => `≈ ${price}/cái`,
    required: "Nhập giá một thùng",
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
    noReference: "Chưa có giá đề xuất",
    referenceLoading: "Đang tải giá gợi ý…",
    referenceFailed: "Không tải được giá gợi ý",
  },
  /** Giá tham chiếu dưới ô đơn giá của từng bậc (14 BR-10) — xem trước, BE kiểm lại khi gửi. */
  reference: {
    label: (price: string, source: string) => `Tham chiếu ${price} (${source.toLowerCase()})`,
    below: (percent: string) => `thấp hơn ${percent}%`,
    above: (percent: string) => `cao hơn ${percent}%`,
    equal: "bằng giá",
    needsApproval: "cần duyệt",
    noReference: "Chưa có giá tham chiếu — cần duyệt",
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
    threshold: (percent: string) => `Thấp hơn tham chiếu >${percent}% cần Quản lý kinh doanh duyệt`,
    saveAndSend: "Lưu và gửi khách",
    saveAndSendForApproval: "Lưu và gửi duyệt giá",
  },
  /** Section titles of the form, in entry order (GIAO-DIEN §1.2). */
  sections: {
    customer: "Khách & giao hàng",
    freight: "Vận chuyển & phí",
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
  /** Delivery plan of the quote (VC-7, VC-9, VC-10; HOP-DONG-API §1.2, §1.7). */
  deliveryPlan: {
    batches: "Số đợt giao dự kiến",
    batchesUnit: "đợt",
    batchesInvalid: "Số đợt giao từ 1 đến 20",
  },
  /** VC-7: the delivery address of the quote, one of the customer's SHIPPING addresses. */
  deliveryAddress: {
    label: "Địa chỉ giao",
    placeholder: "Chọn địa chỉ giao của khách",
    search: "Gõ tên người nhận, số nhà, phường / xã…",
    none: "Không có địa chỉ khớp.",
    empty: "Khách chưa có địa chỉ giao — thêm địa chỉ mới.",
    loading: "Đang tải sổ địa chỉ…",
    failed: "Không tải được sổ địa chỉ của khách.",
    noAccess: "Bạn chưa có quyền xem sổ địa chỉ.",
    needCustomer: "Chọn khách hàng trước.",
    add: "Thêm địa chỉ mới",
    removedFromBook: "đã xoá khỏi sổ địa chỉ",
  },
  /** VC-7: a new address typed on the quote and saved into the customer's address book (`POST /customers/{id}/addresses`). */
  addressDialog: CUSTOMER_ADDRESS_DIALOG_LABELS,
  /** VC-9: the warehouse the goods are expected to leave from, for the route only. */
  originWarehouse: {
    label: "Kho dự kiến xuất",
    placeholder: "Chọn kho",
    search: "Gõ tên hoặc mã kho…",
    none: "Không có kho khớp.",
    loading: "Đang tải danh sách kho…",
    failed: "Không tải được danh sách kho.",
    noAccess: "Bạn chưa có quyền xem kho.",
    hint: "Để ước tính phí",
    /**
     * Gợi ý 1–3 chữ ở cuối mỗi kho (quyết định chủ dự án 2026-12-06): đủ hàng / có x/y thùng (BE `holdsEveryLine`,
     * `availableCartons`) và đủ / thiếu chỗ (BE `exceedsProjected`). Chỉ là gợi ý, Sale tự chọn kho.
     */
    stock: {
      full: "Đủ hàng",
      partial: (available: number, cartons: number) => `Có ${available}/${cartons} thùng`,
    },
    room: { enough: "Đủ chỗ", short: "Thiếu chỗ" },
  },
  /** VC-10: cartons of each line in each planned batch (HOP-DONG-API §1.2). */
  batchGrid: {
    title: "Số thùng từng đợt",
    hint: "Mặc định chia đều",
    line: "Dòng",
    cartons: "Thùng",
    batch: (n: number) => `Đợt ${n}`,
    cell: (lineNo: number, batch: number) => `Số thùng dòng ${lineNo}, đợt ${batch}`,
    evenSplit: "Chia đều",
    evenSplitLabel: (lineNo: number) => `Chia đều dòng ${lineNo}`,
    batchTotals: "Cả đợt",
    cellInvalid: "Số thùng là số nguyên ≥ 0",
    countMismatch: (count: number, batches: number) =>
      `Có ${count} số thùng theo đợt nhưng số đợt dự kiến là ${batches}`,
    sumMismatch: (sum: number, cartons: number) =>
      `Tổng thùng các đợt là ${sum}, không bằng ${cartons} thùng của dòng`,
    batchEmpty: (batches: string) =>
      `Đợt ${batches} không có thùng nào — giảm số đợt hoặc chuyển thùng sang đợt đó`,
  },
  /** The fees card: plate fees typed, the shipping fee derived (VC-1, HOP-DONG-API §1.6). */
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
    shippingDerived: "Tự tính",
    plateHint: "0 = miễn phí",
    plateNone: "Không có phí khuôn",
    shippingMissing: (count: number) => `thiếu ${count} dòng`,
    shippingNone: "không thu",
    /** O-13: a draft saved by the old form with a typed shipping fee and no surcharge yet. */
    legacyTyped: (amount: string) => `Phí nhập tay cũ: ${amount}`,
  },
  /** What a send needs (VC-7, VC-9, VC-2, §1.8), shown before Sales send. */
  sendReadiness: {
    title: "Điều kiện gửi khách",
    address: "Có địa chỉ giao",
    warehouse: "Có kho dự kiến xuất",
    surcharges: "Cước xe / thùng đủ mọi dòng",
    estimate: "Đã ước tính phí",
    measures: "Đủ kích thước thùng",
    done: "đã có",
    missing: "còn thiếu",
  },
} as const;
