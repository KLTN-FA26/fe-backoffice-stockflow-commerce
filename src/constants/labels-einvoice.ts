/**
 * Nhãn tiếng Việt của màn hoá đơn điện tử (docs ecommerce/21-e-invoice). Thuật ngữ theo docs và
 * TT 91/2026/TT-BTC: "hoá đơn nháp", "phát hành", "điều chỉnh", "thay thế", "thông báo sai sót".
 */

import { EINVOICE_SYSTEM_REJECTION_CODES } from "./einvoice";

import type {
  AdjustmentDirection,
  CorrectionBasisRead,
  EInvoiceSystemRejectionCode,
  EInvoiceIssueCheck,
  EInvoiceTypeRead,
  EInvoiceUnknown,
  EInvoiceWarning,
  PortalResultOutcome,
  ProviderEnvironment,
  SignatureStatus,
  WithdrawalBlock,
  WithdrawalProviderState,
} from "./einvoice";

/** Tên hiển thị của nhà cung cấp (BE `EInvoiceProvider.code()`); mã lạ hiện nguyên văn. */
export const EINVOICE_PROVIDER_LABELS: Readonly<Record<string, string>> = {
  SANDBOX: "Sandbox (thử nghiệm, không có giá trị pháp lý)",
  SEPAY_EINVOICE: "SePay eInvoice",
  VIETTEL_SINVOICE: "Viettel SInvoice",
};

/** Môi trường của nhà cung cấp (BE `environment`): SANDBOX / PRODUCTION đọc bằng chữ thường dùng. */
export const EINVOICE_ENVIRONMENT_LABELS = {
  SANDBOX: "Thử nghiệm",
  PRODUCTION: "Thật",
} as const satisfies Record<ProviderEnvironment, string>;

/** Chữ của trang "Cấu hình hoá đơn" (docs 21 §2). */
export const EINVOICE_SETTINGS_LABELS = {
  pageTitle: "Cấu hình hoá đơn điện tử",
  inUse: "Nhà cung cấp đang dùng",
  provider: "Nhà cung cấp",
  environment: "Môi trường",
  endpoint: "Địa chỉ API",
  account: "Tài khoản",
  password: "Mật khẩu",
  passwordSet: "Đã lưu (không hiển thị)",
  notStored: "Chưa lưu",
  noAccountNeeded: "Không cần tài khoản",
  series: "Ký hiệu",
  noSeries: "Chưa có ký hiệu, chưa phát hành được",
  seriesTitle: "Ký hiệu hoá đơn theo năm",
  autoIssue: "Tự phát hành ngay khi giao thành công",
  autoIssueHint: "Nháp có cảnh báo về thuế vẫn chờ Kế toán. Chỉ tắt khi có sự cố.",
  adminOnly: "Chỉ Quản trị hệ thống sửa được",
  accountOf: (provider: string) => `Tài khoản ${provider}`,
  others: "Nhà cung cấp khác",
  use: "Dùng nhà cung cấp này",
  /** The account stands in the server's own configuration (BE `accountInDeployment`): nothing to type here. */
  deployment: {
    ready: "Cấu hình trên máy chủ, đã sẵn sàng",
    notReady: "Cấu hình trên máy chủ, còn thiếu thông tin. Nhờ quản trị máy chủ kiểm tra.",
    unknown: "Cấu hình trên máy chủ",
  },
} as const;

/** Chữ ký số trên XML (BE `EInvoiceSignatureResponse.status`, WF-05 F-18). */
export const SIGNATURE_STATUS_LABELS = {
  VALID: "Hợp lệ, nội dung đúng như lúc ký",
  CONTENT_CHANGED: "Nội dung đã bị sửa sau khi ký",
  SIGNATURE_INVALID: "Chữ ký không hợp lệ",
  NOT_SIGNED: "Không có chữ ký của bên bán",
  UNREADABLE: "Tệp không đọc được (không phải XML hoá đơn)",
  SHA1_UNCHECKED: "Ký bằng SHA-1, hệ thống chưa kiểm được (không phải chữ ký sai)",
  UNKNOWN: "Kết quả kiểm chưa hỗ trợ hiển thị",
} as const satisfies Record<SignatureStatus | EInvoiceUnknown, string>;

/** Câu trả lời của NCC khi BE từ chối rút hoá đơn (`details.providerState`, WF-05 F-12, Q-5). */
export const WITHDRAWAL_PROVIDER_STATE_LABELS = {
  PENDING: "Nhà cung cấp đang xử lý.",
  UNKNOWN: "Nhà cung cấp chưa trả lời rõ về hoá đơn này.",
  NOT_FOUND: "Nhà cung cấp chưa có bản ghi của hoá đơn này.",
  UNCONFIRMED: "Chưa xác nhận được với nhà cung cấp.",
  ISSUED: "Nhà cung cấp đã phát hành.",
  REJECTED: "Nhà cung cấp đã từ chối.",
} as const satisfies Record<WithdrawalProviderState, string>;

/**
 * Vì sao chưa có nút "Rút hoá đơn" (BE `withdrawalBlockedBy`, audit r2 H-2) — hiện thay cho nút trên hoá đơn đang gửi.
 * TOO_RECENT ghép thêm "Rút được từ <giờ>" theo `withdrawableFrom`. NOT_AT_PROVIDER không hiện (hoá đơn không đang gửi).
 */
export const WITHDRAWAL_BLOCK_LABELS = {
  NOT_AT_PROVIDER: "Hoá đơn không chờ nhà cung cấp.",
  PROVIDER_HOLDS: "Nhà cung cấp đang giữ hoá đơn.",
  TOO_RECENT: "Hoá đơn vừa gửi.",
  PROVIDER_STATE_UNCLEAR: "Nhà cung cấp chưa xác nhận.",
  UNKNOWN: "Hiện chưa rút được hoá đơn này.",
} as const satisfies Record<WithdrawalBlock | EInvoiceUnknown, string>;

/** Điều BE thấy khi kiểm lại nháp lúc phát hành tay, không phải cảnh báo lưu trên hoá đơn (WF-05 F-16). */
export const EINVOICE_ISSUE_CHECK_LABELS = {
  BUYER_PROFILE_CHANGED: "Bên mua khác hồ sơ khách",
} as const satisfies Record<EInvoiceIssueCheck, string>;

/** Kết quả ghi lại từ cổng NCC (WF-05 F-13). */
export const PORTAL_RESULT_OUTCOME_LABELS = {
  ISSUED: "Đã phát hành trên cổng nhà cung cấp",
  REFUSED_BY_TAX_AUTHORITY: "Cơ quan thuế từ chối",
} as const satisfies Record<PortalResultOutcome, string>;

export const EINVOICE_TYPE_LABELS = {
  ORIGINAL: "Hoá đơn gốc",
  ADJUSTMENT: "Hoá đơn điều chỉnh",
  REPLACEMENT: "Hoá đơn thay thế",
  UNKNOWN: "Loại hoá đơn chưa hỗ trợ",
} as const satisfies Record<EInvoiceTypeRead, string>;

export const CORRECTION_BASIS_LABELS = {
  ERROR: "Sai sót (mã số thuế, số lượng, giá, thuế suất, tiền)",
  RETURN: "Trả hàng",
  TRADE_DISCOUNT: "Chiết khấu thương mại",
  DELIVERY_FAILED: "Giao hàng thất bại, hệ thống điều chỉnh giảm toàn bộ",
  // P6 (docs 21 §4.4, BR-19): hệ thống lập điều chỉnh tăng / giảm phần chênh số thùng nhận
  DELIVERY_CORRECTED: "Sửa kết quả giao",
  UNKNOWN: "Căn cứ chưa hỗ trợ hiển thị",
} as const satisfies Record<CorrectionBasisRead, string>;

/** Nhãn chiều của hoá đơn điều chỉnh (`direction`, hợp đồng P6). */
export const ADJUSTMENT_DIRECTION_LABELS = {
  INCREASE: "Điều chỉnh tăng",
  DECREASE: "Điều chỉnh giảm",
} as const satisfies Record<AdjustmentDirection, string>;

/** Căn cứ của hoá đơn giảm ghi từ cổng NCC (`EXTERNAL_REDUCTION_BASES`). */
export const EXTERNAL_REDUCTION_BASIS_LABELS = {
  DELIVERY_FAILED: "Giao hàng thất bại",
  // Audit r3 EINV-2: cả hoá đơn gốc của NCC cũ (bản điều chỉnh trả hàng đã huỷ vì không gửi được), không chỉ hoá đơn thay thế
  RETURN: "Trả hàng (hàng đã hoàn tiền)",
  // Audit r3 EINV-2: điều chỉnh sai sót đã thoả thuận, lập trong hệ thống nhưng không gửi được nên đã huỷ để làm trên cổng
  ERROR: "Điều chỉnh sai sót (bản nháp đã huỷ để làm trên cổng)",
} as const;

export const EINVOICE_LABELS = {
  navGroup: "Hoá đơn",
  /** Hộp "Lập hoá đơn nháp" — chọn lô giao đã giao thành công thay vì gõ mã (UX audit S21-1). */
  drawUp: {
    title: "Lập hoá đơn nháp",
    submit: "Lập nháp",
    shipmentLabel: "Lô giao",
    shipmentHint: "Lô đã giao",
    shipmentLoadError: "Lỗi tải đợt",
    retry: "Thử lại",
    remainderOption: "Phần phí còn lại",
    invoiceState: (status: string) => `hoá đơn ${status.toLowerCase()}`,
    noInvoice: "chưa có hoá đơn",
    byDate: (date: string) => `Lô giao ngày ${date}`,
    truncated: (shown: number, total: number) => `Có thể thiếu lô (${shown}/${total})`,
    orderLabel: "Đơn hàng",
    orderPlaceholder: "Tìm theo số đơn, tên người liên hệ, SĐT…",
    orderChosen: (orderNumber: string) => `Đơn ${orderNumber}`,
    changeOrder: "Đổi đơn",
  },
  list: {
    navLabel: "Hoá đơn điện tử",
    pageTitle: "Hoá đơn điện tử",
    pendingPreset: "Chờ phát hành",
    overdueOnly: "Quá hạn phát hành",
    /** WF-05 Q-10: hoá đơn phát hành sau ngày giao (cảnh báo ISSUED_LATE). */
    lateOnly: "Hoá đơn lập trễ",
    statusAll: "Mọi trạng thái",
    typeAll: "Mọi loại",
    issued: "Ngày lập",
    issuedFrom: "Từ ngày",
    issuedTo: "Đến ngày",
    warnings: "Cần chú ý",
    typeSearch: "Tìm loại…",
    noOption: "Không có mục phù hợp.",
    yes: "Có",
    orderChip: "Đơn hàng",
    /** Chip lọc theo đơn khi chưa có dòng nào mang số đơn — không hiện UUID. */
    orderChipUnknown: "Đơn đã chọn",
    customerChip: "Khách hàng",
    /**
     * HOP-DONG-API-1 §C-I I-1 `responsibleToMe`: khách người xem đang phụ trách hoặc đang lo thay hôm nay (QUYET-DINH B4).
     * Mặc định bật với hồ sơ công việc "Kinh doanh".
     */
    responsibleToMe: "Khách của tôi",
    /** Chip lọc theo cảnh báo (`?warning=`, liên kết từ "Việc của bạn"). */
    warningChip: "Cảnh báo",
    /** Chip "Gửi trước" — hoá đơn đang gửi quá 30 phút (link từ Tổng quan tài chính). */
    submittedBeforeChip: "Đã gửi trước",
    /** Tên ngắn của cảnh báo trên chip lọc; cảnh báo khác hiện mã nguyên văn. */
    warningShort: {
      BUYER_PROFILE_INCOMPLETE: "Thiếu thông tin bên mua",
      BUYER_EMAIL_MISSING: "Thiếu e-mail nhận hoá đơn",
      TAX_CLASS_UNKNOWN: "Chưa xác định nhóm thuế",
      UNKNOWN_TO_PROVIDER: "Nhà cung cấp không biết giao dịch",
      SIGNATURE_INVALID: "Chữ ký số không hợp lệ",
    } as Readonly<Record<string, string>>,
    clearFilters: "Bỏ bộ lọc",
    createAria: "Tạo mới hoá đơn",
    createTitle: "Lập hoá đơn nháp",
    emptyTitle: "Chưa có hoá đơn điện tử",
    emptyDescription: "Sẽ có khi lô hàng giao xong.",
    noReadDescription: "Bạn chưa có quyền xem hoá đơn.",
  },
  columns: {
    reference: "Số hoá đơn",
    type: "Loại",
    order: "Đơn hàng",
    shipment: "Lô giao",
    buyer: "Bên mua",
    issueDate: "Ngày lập",
    dueAt: "Hạn phát hành",
    grandTotal: "Tổng có thuế",
    status: "Trạng thái",
    noTaxCode: "Thiếu MST",
    overdue: "Quá hạn phát hành",
  },
  /**
   * HOP-DONG-API-1 §E8: người không xử lý hoá đơn (không có `einvoices:UPDATE`, vd Sale) chỉ thấy điều mình phải bổ sung
   * trên hồ sơ pháp lý của khách — không thấy cảnh báo thuế / nhà cung cấp của Kế toán.
   */
  salesTodo: {
    title: "Cần bổ sung hồ sơ pháp lý của khách",
    BUYER_PROFILE_INCOMPLETE: "Thiếu tên / MST / địa chỉ bên mua",
    BUYER_EMAIL_MISSING: "Thiếu e-mail bên mua",
    openProfile: "Mở hồ sơ pháp lý của khách",
  },
  detail: {
    general: "Thông tin chung",
    contract: "Hợp đồng",
    basis: "Căn cứ",
    issuedAt: "Phát hành lúc",
    deliveredOn: "Ngày giao",
    reversedAt: "Đã giảm toàn bộ lúc",
    taxAuthorityCode: "Mã cơ quan thuế",
    lookupCode: "Mã tra cứu",
    agreement: "Văn bản thoả thuận",
    remainderFees: "Phần phí còn lại",
    /** WF-05 HĐ-3: lần giao của hoá đơn bị sửa thành thất bại (`deliveryFailedAt`). */
    deliveryFailedAt: "Giao thất bại lúc",
    buyer: "Bên mua",
    seller: "Bên bán",
    lines: "Dòng hàng",
    /** Một thuế suất cho cả hoá đơn: chỉ cần nói mức; nhiều mức thì mỗi mức một dòng tiền. */
    rateOnly: (rate: string) => `Thuế suất ${rate}`,
    rateSplit: (rate: string, tax: string, amount: string) => `${rate}: ${tax} trên ${amount}`,
    /** Ghi tắt như trên hoá đơn: hàng không chịu thuế, khác với thuế suất 0%. */
    notTaxable: "KCT",
    inWords: (words: string) => `Bằng chữ: ${words}`,
    waiting: "Đang chờ nhà cung cấp trả kết quả. Trang tự cập nhật.",
    providerCalls: "Nhật ký gọi nhà cung cấp",
    providerCallsFailed: "Không tải được nhật ký gọi nhà cung cấp.",
    providerCallsEmpty: "Chưa gọi nhà cung cấp lần nào.",
    corrections: "Điều chỉnh / thay thế",
    correctionsFailed: "Không tải được hoá đơn điều chỉnh, thay thế.",
    errorNotices: "Thông báo sai sót",
    errorNoticesFailed: "Không tải được thông báo sai sót.",
    /** #286: hoá đơn gốc của hoá đơn điều chỉnh / thay thế — ký hiệu + số do BE kèm. */
    original: "Hoá đơn gốc",
    viewOriginal: "Xem hoá đơn gốc",
    recordedBy: (name: string) => `bởi ${name}`,
    signature: "Chữ ký số",
    /** WF-05 F-13: hoá đơn ghi lại từ cổng NCC, không phát hành qua API. */
    issuedViaPortal: "Ghi lại từ cổng nhà cung cấp",
    pastDue: "quá hạn",
    notFoundTitle: "Không tìm thấy hoá đơn điện tử",
    notFoundDescription: "Hoá đơn không tồn tại hoặc đường dẫn không hợp lệ.",
  },
  actions: {
    revise: "Sửa nháp",
    refreshBuyer: "Làm mới bên mua",
    issue: "Phát hành",
    void: "Huỷ nháp",
    reconcile: "Kiểm tra lại",
    resubmit: "Gửi lại như giao dịch mới",
    reopen: "Mở lại thành nháp",
    withdraw: "Rút hoá đơn",
    attachAgreement: "Gắn thoả thuận",
    adjust: "Lập điều chỉnh",
    replace: "Lập thay thế",
    notifyError: "Thông báo sai sót",
    // WF-05 Q-8 (F-13, F-14), BE-11 (F-15)
    recordPortalResult: "Ghi kết quả từ cổng NCC",
    recordExternalReduction: "Ghi hoá đơn giảm làm trên cổng NCC",
    voidUnsendable: "Huỷ bản không gửi được",
    reduceFailedDelivery: "Lập bản giảm do giao thất bại",
    resendEmail: "Gửi lại hoá đơn qua e-mail",
    /**
     * `POST /einvoices/{id}/email` trả 404 `EINVOICE_NOT_FOUND` cho hoá đơn của khách người gọi không (còn) lo — cùng câu
     * trả như hoá đơn không có, BE không nói hoá đơn thuộc ai (C-I, nhánh sửa BE-1 MINOR-3).
     */
    resendEmailNotFound: "Không tìm thấy hoá đơn hoặc bạn không còn phụ trách khách này",
    downloadXml: "Tải XML",
    downloadPdf: "Tải PDF",
    /** Nút mũi tên cạnh nút chính. */
    more: "Thao tác khác với hoá đơn",
    /** Vì sao "Lập điều chỉnh", "Lập thay thế" tắt: chưa biết hoá đơn đã có bản nào thì chưa lập được. */
    correctionsUnread: "Chưa tải được hoá đơn điều chỉnh, thay thế. Tải lại ở khối bên dưới.",
  },
  /** Hộp xác nhận phát hành / rút hoá đơn (câu hỏi và mô tả: `confirm-copy.ts`). */
  confirm: {
    warningsSeen: "Phát hành nghĩa là đã xem các cảnh báo sau:",
    late: "Ngày giao đã qua: hoá đơn mang ngày hôm nay và nhãn “Lập trễ”. Nhập lý do phát hành trễ.",
    supportHint: "Bắt buộc khi nhà cung cấp không xác nhận được kết quả.",
  },
  resend: {
    title: "Gửi lại hoá đơn qua e-mail?",
    description: (reference?: string) =>
      `Gửi ${reference ? `hoá đơn ${reference}` : "hoá đơn này"} kèm PDF và XML tới e-mail nhận hoá đơn của khách. Mỗi lần bấm, khách nhận thêm một thư.`,
    requested: (recipient: string) =>
      recipient ? `Đã yêu cầu gửi tới ${recipient}.` : "Đã yêu cầu gửi lại.",
  },
  lineColumns: {
    no: "#",
    name: "Tên hàng",
    quantity: "Số lượng",
    unitPrice: "Đơn giá",
    taxRate: "Thuế suất",
    amount: "Thành tiền",
    tax: "Tiền thuế",
  },
  signatureCheck: {
    check: "Kiểm tra chữ ký số",
    checking: "Đang kiểm…",
    otherFile: "Kiểm một tệp XML khác",
    otherFileHint: "Bản khách gửi lại hoặc bản nghi bị sửa. Hệ thống không lưu tệp.",
    fileLabel: "Tệp XML cần kiểm",
    checkFile: "Kiểm tệp",
  },
  callColumns: {
    at: "Lúc",
    operation: "Việc",
    outcome: "Kết quả",
    reference: "Mã theo dõi của nhà cung cấp",
    transaction: "Mã giao dịch",
  },
  register: {
    pageTitle: "Bảng kê hoá đơn",
    summary: "Tổng của kỳ",
    count: "Hoá đơn đã phát hành",
    /** Bảng kê trả cả hoá đơn cũ lẫn hoá đơn thay thế nó, nên tổng của kỳ có cả hai. */
    includesReplaced: (count: string) => `Gồm ${count} hoá đơn đã bị thay thế.`,
    exportCsv: "Xuất CSV",
    fileName: (from: string, to: string) => `bang-ke-hoa-don_${from}_${to}.csv`,
    table: "Hoá đơn đã phát hành trong kỳ",
    referenceAndOrder: "Số hoá đơn / Đơn hàng",
    ofOriginal: (reference: string) => `Của hoá đơn ${reference}`,
    empty: "Không có hoá đơn nào được lập trong kỳ này",
  },
  warnings: {
    BUYER_PROFILE_INCOMPLETE: "Thiếu tên / MST / địa chỉ bên mua",
    // BE HĐ-8: không chặn Kế toán phát hành tay, chỉ chặn tự phát hành
    // WF-05 Q-14 + Q-22 BR-06: email không phải nội dung bắt buộc của hoá đơn — không chặn cả tự phát hành; BE gửi thư
    BUYER_EMAIL_MISSING: "Thiếu e-mail bên mua",
    TAX_RATE_DIFFERS_FROM_CONTRACT: "Thuế suất khác hợp đồng",
    TAX_RATE_NOT_ON_CONTRACT: "Thuế suất chưa chốt",
    // BE PR #369 (defect 4): kiểm lại ngay trước khi tự phát hành
    TAX_RATE_OUT_OF_DATE: "Thuế suất đã cũ",
    // BE HĐ-7: dòng 0% = không chịu thuế (KCT), NCC chưa ghi được
    TAX_EXEMPT_NOT_SUPPORTED: "Có dòng không chịu thuế",
    UNKNOWN_TO_PROVIDER: "Nhà cung cấp không biết giao dịch",
    // BE HĐ-8: hoá đơn vẫn có hiệu lực, chưa gửi khách — lập hoá đơn thay thế
    SIGNATURE_INVALID: "Chữ ký số không hợp lệ",
    EARLIER_INVOICE_PENDING: "Còn hoá đơn ngày lập sớm hơn chưa phát hành",
    // WF-05 Q-21 (Luật GTGT 48/2024 Điều 9 khoản 4): không xác định được mức thì tính mức cao nhất
    TAX_CLASS_UNKNOWN: "Chưa xác định nhóm thuế",
    // WF-05 Q-10: hoá đơn mang ngày phát hành, sau ngày giao
    ISSUED_LATE: "Phát hành trễ",
    unknown: "Cảnh báo mới",
  } satisfies Record<EInvoiceWarning | "unknown", string>,
  /** `rejectionCode` hệ thống tự ghi (không phải NCC từ chối) — câu thay cho "Nhà cung cấp từ chối". */
  /** Audit r3 EINV-3 (QĐ HĐ-1 bước 3): tra lại giao dịch cũ sau khi rút (BE `watchUntil` / `watchFoundAt`). */
  watch: {
    until: (day: string) => `Đang tra tới ${day}`,
    ended: (day: string) => `Đã tra tới ${day}: không phát hành`,
    found: (at: string) => `Giao dịch cũ đã phát hành (${at})`,
  },
  rejections: {
    UNKNOWN_TO_PROVIDER: "Nhà cung cấp xác nhận không giữ hoá đơn này",
    // BE HĐ-1: Kế toán rút hoá đơn kẹt ở NCC; rejectionMessage = điều Kế toán đã kiểm tra
    WITHDRAWN_NO_PROVIDER_RECORD: "Đã rút khỏi nhà cung cấp (nhà cung cấp không có bản ghi)",
    // WF-05 Q-5: rejectionMessage = số phiếu / nội dung trả lời của hỗ trợ NCC; BE tự tra lại giao dịch cũ 30 ngày
    WITHDRAWN_RESULT_UNCONFIRMED: "Đã rút (chưa xác nhận)",
    // WF-05 Q-8: rejectionMessage = điều Kế toán đã kiểm trên cổng NCC
    REFUSED_BY_TAX_AUTHORITY: "Cơ quan thuế từ chối",
  } satisfies Record<EInvoiceSystemRejectionCode, string>,
} as const;

/** Vì sao hoá đơn bị từ chối: mã hệ thống tự ghi có câu riêng; mã của nhà cung cấp hiện nguyên văn sau tên bên từ chối. */
export function rejectionLabel(code: string | null | undefined): string {
  const system = EINVOICE_SYSTEM_REJECTION_CODES.find((value) => value === code);
  if (system) return EINVOICE_LABELS.rejections[system];
  return `Nhà cung cấp từ chối${code ? ` (${code})` : ""}`;
}

/** Nhãn "Lập trễ N ngày" (WF-05 Q-1 / Q-10); không biết ngày giao → "Lập trễ". */
export function lateIssueLabel(days: number | null): string {
  return days != null && days > 0 ? `Lập trễ ${days} ngày` : "Lập trễ";
}
