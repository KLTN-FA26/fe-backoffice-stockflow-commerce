/** Chữ của form báo giá và hộp thoại gửi / tạo đơn (docs 14 §4.1). */

export const QUOTE_FORM_LABELS = {
  /** Hậu tố nhãn của ô không bắt buộc (S01-14): ô bắt buộc có dấu * đỏ, ô tuỳ chọn ghi rõ. */
  optional: "(không bắt buộc)",
  sku: {
    label: "Sản phẩm (SKU riêng)",
    placeholder: "Chọn sản phẩm…",
    search: "Gõ tên sản phẩm hoặc mã SKU…",
    none: "Không có sản phẩm khớp.",
  },
  /** F2 (03/12/2026): a line drawn from the customer's request keeps its SKU (the design the customer fixed). */
  skuLocked: "Theo yêu cầu báo giá của khách",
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
    noSkus: "Khách chưa có SKU riêng đang bán (SKU cấp khi thiết kế được duyệt).",
  },
  validity: {
    daysLeft: (days: number) => `Còn ${days} ngày`,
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
    fromReference: (price: string, source: string) => `Gợi ý ${price} (${source.toLowerCase()})`,
    noReference: "Chưa có giá tham chiếu",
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
    needsApproval: (count: number) => `${count} dòng cần Quản lý kinh doanh duyệt giá`,
    pending: "Một số dòng chưa đủ dữ liệu — hệ thống kiểm khi gửi",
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
    terms: "Điều khoản",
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
    needPrices: "Bước tiếp theo: nhập đủ giá và phí, rồi Gửi khách.",
    readyToSend: "Báo giá đã đủ giá và phí — kiểm tra rồi bấm Gửi khách.",
  },
  send: { to: "Gửi cho", validUntil: "Hiệu lực đến hết ngày" },
  convert: {
    defaultAddress: "Địa chỉ mặc định của khách",
    shippingLabel: "Địa chỉ giao hàng",
    billingLabel: "Địa chỉ xuất hoá đơn",
    /** VC-8: the order goes to the address the customer accepted on the quote; Sales do not change it here. */
    fixedNote:
      "Khách đã chấp nhận địa chỉ này trên báo giá — đơn giao tới đây. Muốn đổi thì đổi địa chỉ sau khi lên đơn.",
    /** VC-8: a quote sent before the delivery address existed — Sales choose the address by hand, no default. */
    legacyRequired: "Báo giá này chưa có địa chỉ giao: chọn địa chỉ giao của khách cho đơn.",
    shippingPlaceholder: "Chọn địa chỉ giao",
    shippingMissing: "Chọn địa chỉ giao cho đơn",
    noShipping: "Khách chưa có địa chỉ giao trong sổ địa chỉ — thêm địa chỉ cho khách rồi tạo đơn.",
    loadFailed: "Không tải được sổ địa chỉ của khách — chưa tạo đơn được, thử lại sau.",
    /** Without `customer-addresses:READ` the address book cannot be read, so the address cannot be chosen here. */
    noAccess:
      "Tài khoản của bạn chưa có quyền xem sổ địa chỉ của khách (Xem địa chỉ khách hàng) nên chưa chọn được địa chỉ giao cho đơn. Nhờ quản trị hệ thống cấp quyền này cho vai trò của bạn.",
    billingFallback: "Không tải được sổ địa chỉ — hoá đơn dùng địa chỉ mặc định của khách.",
  },
  /** Delivery plan of the quote (VC-7, VC-9, VC-10; HOP-DONG-API §1.2, §1.7). */
  deliveryPlan: {
    batches: "Số đợt giao dự kiến",
    batchesUnit: "đợt",
    batchesInvalid: "Số đợt giao từ 1 đến 20",
    province: "Tỉnh / thành giao",
    provincePlaceholder: "Chọn tỉnh / thành",
    provinceSearch: "Gõ tên tỉnh / thành…",
    provinceLoading: "Đang tải danh sách tỉnh / thành…",
    provinceEmpty: "Không có tỉnh / thành khớp.",
    provinceFailed: "Không tải được danh sách tỉnh / thành.",
    provinceRetry: "Thử lại",
    provinceIncomplete: "Chọn lại tỉnh / thành giao trong danh sách",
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
    noAccess:
      "Tài khoản của bạn chưa có quyền xem sổ địa chỉ của khách (Xem địa chỉ khách hàng), nên chưa chọn được địa chỉ giao và chưa gửi được báo giá. Nhờ quản trị hệ thống cấp quyền này cho vai trò của bạn.",
    needCustomer: "Chọn khách hàng trước.",
    add: "Thêm địa chỉ mới",
    removedFromBook: "đã xoá khỏi sổ địa chỉ",
  },
  /** VC-7: a new address typed on the quote and saved into the customer's address book (`POST /customers/{id}/addresses`). */
  addressDialog: {
    title: "Thêm địa chỉ giao",
    description: "Địa chỉ được lưu vào sổ địa chỉ của khách và chọn ngay cho báo giá này.",
    recipient: "Người nhận",
    phone: "Số điện thoại",
    line1: "Số nhà, tên đường",
    line1Placeholder: "Gõ địa chỉ để có gợi ý…",
    line2: "Toà nhà, ghi chú",
    province: "Tỉnh / thành",
    provincePlaceholder: "Chọn tỉnh / thành",
    provinceSearch: "Gõ tên tỉnh / thành…",
    ward: "Phường / xã",
    wardPlaceholder: "Chọn phường / xã",
    wardSearch: "Gõ tên phường / xã…",
    wardNeedsProvince: "Chọn tỉnh / thành trước",
    loading: "Đang tải danh sách…",
    empty: "Không có mục khớp.",
    failed: "Không tải được danh sách.",
    retry: "Thử lại",
    submit: "Lưu và chọn",
    errors: {
      recipient: "Nhập tên người nhận",
      line1: "Nhập số nhà, tên đường",
      province: "Chọn tỉnh / thành",
      ward: "Chọn phường / xã",
      tooLong: (max: number) => `Tối đa ${max} ký tự`,
    },
  },
  /** VC-9: the warehouse the goods are expected to leave from, for the route only. */
  originWarehouse: {
    label: "Kho dự kiến xuất",
    placeholder: "Chọn kho",
    search: "Gõ tên hoặc mã kho…",
    none: "Không có kho khớp.",
    loading: "Đang tải danh sách kho…",
    failed: "Không tải được danh sách kho.",
    noAccess:
      "Tài khoản của bạn chưa có quyền xem danh sách kho (Xem kho). Nhờ quản trị hệ thống cấp quyền này cho vai trò của bạn.",
    hint: "Chỉ để ước tính phí vận chuyển",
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
    shippingDerived: "= Σ phụ phí/thùng × thùng",
    plateHint: "0 = miễn phí",
    plateLater:
      "Phí khuôn in: SKU nào in lần đầu thì hệ thống tự thêm dòng phí khuôn khi bạn bấm Lưu nháp — sau đó nhập số tiền ở đây.",
    plateNone:
      "Không có phí khuôn: các SKU đã lưu đều đã từng sản xuất. Thêm SKU in lần đầu thì bấm Lưu nháp để hệ thống thêm phí khuôn.",
    shippingMissing: (count: number) => `chưa đủ phụ phí (${count} dòng chưa nhập)`,
    shippingNone: "không thu",
    /** O-13: a draft saved by the old form with a typed shipping fee and no surcharge yet. */
    legacyTyped: (amount: string) =>
      `Nháp này có phí vận chuyển nhập tay ${amount}. Lưu lại sẽ thay bằng tổng phụ phí từng dòng — nhập phụ phí trước khi gửi khách.`,
  },
  /** What a send needs (VC-7, VC-9, VC-2, §1.8), shown before Sales send. */
  sendReadiness: {
    title: "Đủ điều kiện gửi khách",
    address: "Có địa chỉ giao",
    warehouse: "Có kho dự kiến xuất",
    surcharges: "Mọi dòng có phụ phí vận chuyển / thùng",
    estimate: "Ngân sách vận chuyển đã ước tính đúng báo giá",
    measures: "Mọi SKU có kích thước thùng để tính phí vận chuyển",
    done: "đã có",
    missing: "còn thiếu",
  },
} as const;
