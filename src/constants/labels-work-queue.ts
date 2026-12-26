/**
 * Nhãn trang "Việc của bạn" (HOP-DONG-API-1 §E2, bố cục "Kiểu C" chủ dự án duyệt 2026-12-02). Quy ước câu chữ: tên hàng
 * = danh từ chính trước, rồi tình trạng — đọc riêng (kể cả trên dải "Làm ngay") vẫn hiểu. Thuật ngữ theo glossary
 * kltn-docs và tên màn đích: Khách tiềm năng, Hội thoại, Chuyển cấp, Ca giao thất bại, Đợt thanh toán, Treo tín dụng,
 * Đề nghị cấp hạn mức, Lịch thanh toán mặc định, Mẫu in, Sale phụ trách, bên mua, e-mail, Phiếu nhận, Lô giao, Chuyến xe.
 */
export const WORK_QUEUE_LABELS = {
  title: "Việc của bạn",
  updatedAt: (time: string) => `Cập nhật lúc ${time}`,
  refresh: "Làm mới",
  refreshing: "Đang làm mới số liệu",
  error: "Không tải được",
  retry: "Thử lại",
  retryRow: (label: string) => `Thử lại: ${label}`,
  loading: "Đang tải",
  unknown: "—",
  /**
   * Tên truy cập của hàng việc: nhãn thấy được đứng đầu (WCAG 2.5.3), rồi số đếm (hoặc "Đang tải"), mức khẩn bằng chữ —
   * không chỉ bằng màu — và việc link làm.
   */
  openList: (label: string, count: string, note?: string) =>
    `${label}, ${count}${note ? `, ${note}` : ""}, mở danh sách`,
  /** Hàng chờ chỉ có một chứng từ: nói luôn đó là chứng từ nào, link mở thẳng nó. */
  openItem: (label: string, item: string, note?: string) =>
    `${label}, ${item}${note ? `, ${note}` : ""}`,
  overdueTag: "quá hạn",
  /**
   * Thời gian chờ của mục lâu nhất (HOP-DONG-API-A §3 `oldestSince` / `oldestSentAt`): chữ trên hàng ngắn ("3 ngày"),
   * câu đủ trong tooltip và tên truy cập.
   */
  age: {
    title: (text: string) => `Mục chờ lâu nhất: ${text}`,
    note: (text: string) => `chờ lâu nhất ${text}`,
    pastFollowUp: (days: number) => `Quá ${days} ngày chưa trả lời`,
  },
  waitingNote: "đang chờ người khác",
  waitingCaption: "Đang chờ người khác",
  areaTotal: (count: string) => `${count} việc của bạn`,
  summary: {
    items: (count: string) => `${count} việc`,
    /** Tổng chưa biết (còn hàng đang tải hoặc lỗi): nói đang đếm, không hiện "— việc" (vòng kiểm 3 S9, M1). */
    counting: "Đang đếm việc…",
    overdue: (count: string) => `${count} quá hạn`,
    waiting: (count: string) => `${count} đang chờ người khác`,
  },
  /** Phạm vi đếm, cuối dòng tóm tắt — Kinh doanh đếm theo khách mình (`responsibleToMe`, QUYET-DINH B4). */
  scope: {
    sales: "Khách bạn phụ trách hoặc đang lo thay",
    "sales-lead": "Cả bộ phận kinh doanh",
    finance: "Toàn công ty",
    operations: "Theo phạm vi dữ liệu của bạn",
  },
  urgent: {
    title: "Làm ngay",
    region: "Việc quá hạn cần làm ngay",
  },
  /** Nút mở các hàng bằng 0, dưới lưới việc (chủ dự án duyệt 23/12/2026). */
  idle: (count: number) => `${count} mục không có việc`,
  /** Nhãn ngắn ở dòng đầu khi mọi hàng đều 0. */
  cleared: {
    title: "Hết việc",
    /**
     * Kho và sản xuất: chỉ chứng từ toàn kho đã hết — việc theo từng kho (lấy, cất, kiểm thùng…) vẫn có thể còn ở "Tổng
     * quan sàn kho", nên không nói "hết việc".
     */
    operationsTitle: "Hết chứng từ",
  },
  quickLinks: {
    label: "Mở nhanh:",
    receipts: "Phiếu nhận",
    shipments: "Lô giao",
    loads: "Chuyến xe",
    productionOrders: "Đơn sản xuất",
    plateSets: "Bộ khuôn",
  },
  areas: {
    chat: "Khách & chat",
    collections: "Thu tiền",
    credit: "Tín dụng",
    invoices: "Hoá đơn",
    quotes: "Báo giá",
    costing: "Giá vốn",
    contracts: "Hợp đồng & đơn",
    afterSales: "Sau bán",
    customers: "Khách hàng & Sale",
    products: "Sản phẩm",
    receiving: "Nhập kho",
    stock: "Tồn kho",
    dispatch: "Xuất & giao",
    production: "Sản xuất & thiết kế",
  },
  rows: {
    // Kinh doanh
    awaitingReplyConversations: "Hội thoại khách chờ bạn trả lời",
    internalQuestions: "Câu hỏi nội bộ chờ bạn trả lời",
    assignedLeads: "Khách tiềm năng được giao, chưa liên hệ",
    projectReady: "Yêu cầu báo giá đã sẵn sàng",
    projectWaitingDesign: "Yêu cầu báo giá chờ thiết kế",
    quoteChangesRequested: "Báo giá khách yêu cầu sửa",
    quoteAccepted: "Báo giá khách đã chấp nhận, chờ tạo đơn",
    quoteExpiring: "Báo giá sắp hết hiệu lực (≤ 3 ngày)",
    // HOP-DONG-API-A §3: báo giá SENT khách chưa chấp nhận / chưa yêu cầu sửa
    quoteUnanswered: "Báo giá chưa trả lời",
    /** Lượt thiết kế khách gửi, Sale xem trước rồi mới chuyển Điều phối; tên theo trang nó mở. */
    designsToReview: "Thiết kế chờ Sale xem",
    ordersDraft: "Đơn nháp chưa gửi hợp đồng",
    contractDraftRejected: "Hợp đồng bị từ chối điều khoản",
    contractAwaitingCustomer: "Hợp đồng chờ khách ký",
    contractAwaitingCompany: "Hợp đồng chờ công ty ký",
    samplesAwaitingCustomer: "Mẫu in chờ khách duyệt",
    ordersWithDelayAlert: "Đơn có nguy cơ trễ hạn",
    cancellationsPending: "Yêu cầu huỷ đơn chờ xử lý",
    // P7 (docs 17 §5.7, 00 §2.6): mục "giao thất bại chưa quyết" của trang việc Sale
    deliveriesToDecide: "Giao thất bại chưa quyết",
    // D58 §2.I: ca chờ quyết đã quá hạn khách trả lời — Sale gửi thông báo rồi chấm dứt (`NOTICE`)
    deliveriesOverdue: "Ca giao thất bại quá hạn trả lời",
    // GT-43 (hợp đồng API P8 §L1): thẻ SENT — Sale thống nhất với khách rồi chọn hướng và thực hiện
    shortfallsToChoose: "Thẻ giao thiếu chờ Sale chọn hướng",
    // P7 (docs 17 §4.16 bước 73): thẻ bớt chọn sẵn (trong ngưỡng / quá hạn), chờ Sale bấm Thực hiện
    shortfallsToExecute: "Thẻ giao thiếu chờ thực hiện",
    returnsOpen: "Yêu cầu trả hàng đang xử lý",
    installmentsOwing: "Đợt thanh toán đã đến mốc, còn nợ",
    installmentsOverdue: "Đợt thanh toán quá hạn",
    invoicesBuyerIncomplete: "Hoá đơn thiếu thông tin bên mua",
    invoicesEmailMissing: "Hoá đơn thiếu e-mail nhận hoá đơn",
    // Quản lý kinh doanh
    priceReviewPending: "Báo giá chờ duyệt giá",
    termsReviewPending: "Hợp đồng chờ duyệt điều khoản",
    companySignaturePending: "Hợp đồng khách đã ký, chờ công ty ký",
    customersNeedAssignment: "Khách cần giao lại Sale phụ trách",
    customersUnassigned: "Khách chưa có Sale phụ trách",
    newLeads: "Khách tiềm năng mới chưa giao Sale",
    ownerChangeRequests: "Yêu cầu đổi Sale chờ quyết định",
    chatsOverdue: "Hội thoại quá hạn phản hồi",
    chatsUnassigned: "Hội thoại chưa có Sale nhận",
    chatsEscalated: "Hội thoại được chuyển cấp",
    // Kế toán
    bankReceived: "Tiền đã nhận, hệ thống đang khớp",
    bankNeedsReview: "Tiền đã nhận, cần gán tay",
    contractCreditReviews: "Hợp đồng chờ duyệt tín dụng",
    creditHolds: "Đơn bị treo tín dụng",
    creditRequestsPending: "Đề nghị cấp hạn mức chờ duyệt",
    paymentSchedulesAwaiting: "Lịch thanh toán mặc định chờ duyệt",
    invoicesDraft: "Hoá đơn nháp chờ phát hành",
    invoicesRejected: "Hoá đơn bị từ chối phát hành",
    invoicesSubmitting: "Hoá đơn đã gửi, chờ kết quả",
    // HOP-DONG-API-1 §E8: Sale bổ sung hồ sơ pháp lý của khách — với Kế toán đây là việc chờ người khác
    invoicesBuyerAwaitingSales: "Hoá đơn chờ bổ sung thông tin bên mua",
    refundsOutstanding: "Khoản hoàn tiền chưa trả xong",
    returnsSettlementPending: "Trả hàng chờ quyết toán",
    returnsVatAdjustment: "Trả hàng cần điều chỉnh hoá đơn VAT",
    // Kho và sản xuất
    receiptsDraft: "Phiếu nhận chờ kiểm đếm",
    // Tab "Đang nhận" (mặc định) của màn phiếu nhập hàng hoàn
    returnReceiptsDraft: "Phiếu nhập hàng hoàn đang nhận",
    adjustmentsPending: "Điều chỉnh tồn chờ duyệt",
    shipmentsReady: "Lô giao sẵn sàng xuất",
    loadsPlanned: "Chuyến xe chờ phân xe & tài xế",
    loadsAssigned: "Chuyến xe đã phân xe, chờ bàn giao",
    productionDrafts: "Đơn sản xuất nháp chưa gửi",
    /** Soát luồng L5: đợt giao thiếu hàng chưa có đơn sản xuất phủ, đơn đã có kho xuất (lập được ngay). */
    poNeeded: "Cần lập đơn sản xuất",
    /** Soát luồng L3/L4: đơn Đã xác nhận mà Sale chưa chọn kho xuất (chưa giữ hàng, Điều phối chưa lập được). */
    ordersAwaitingWarehouse: "Đơn đã xác nhận, cần chọn kho xuất",
    /** Soát luồng L7: đợt giao giữ đủ thùng, kho xuất kho được ngay. */
    batchesReleasable: "Đợt giao / giao lại đủ hàng, chờ xuất kho",
    designReviewRounds: "Lượt duyệt thiết kế đang chờ",
    // Việc mẫu in (D137) — ba ngăn của màn "Việc mẫu in"
    // Vòng kiểm 3 (P2): nói rõ việc phải làm — chụp và tải ảnh mẫu lên để mở vòng mẫu
    sampleNeedsRound: "Đơn sản xuất cần tải mẫu in",
    sampleReprint: "SKU khách yêu cầu in lại, chờ tải ảnh mẫu mới",
    sampleAwaitingCustomer: "Vòng mẫu đang chờ khách duyệt",
    // Ô "Yêu cầu báo giá mới" của bố cục cũ (L-12): mọi yêu cầu theo dự án đang mở
    quoteRequestsOpen: "Yêu cầu báo giá đang mở",
    // Đợt báo giá theo giá vốn (BE PR #680): số ngày khớp `WORK_QUEUE_LIMITS` (mặc định thông báo của BE)
    // Yêu cầu xin giá (18/12): hàng của Điều phối, Kế toán, Sale
    pricingAwaitingRoute: "Yêu cầu chờ xác nhận đáp ứng",
    pricingRouteOverdue: "Xác nhận đáp ứng quá hạn",
    pricingAwaitingCost: "Yêu cầu chờ giá vốn",
    pricingCostOverdue: "Chờ giá vốn quá hạn",
    pricingCosted: "Đã có giá, chờ lập báo giá",
    pricingReturned: "Yêu cầu bị trả lại",
    costSheetsExpiring: "Giá vốn sắp hết hạn (≤ 7 ngày)",
    plateSetsExpiring: "Khuôn sắp hết hạn (≤ 30 ngày)",
    redeliveryFeesPending: "Phí giao lại chờ nhập",
    redeliveryRefundsOwed: "Phí giao lại phải hoàn",
    addressSurchargesPending: "Phụ phí đổi địa chỉ chờ nhập",
  },
} as const;

/** Trang chủ của người quản trị hệ thống (kiểu trung tâm quản trị: mục cần chú ý, người dùng, vai trò). */
export const ADMIN_HOME_LABELS = {
  scope: "Quản trị hệ thống",
  attentionCount: (count: string) => `${count} mục cần chú ý`,
  attention: "Cần chú ý",
  attentionClear: "Không có tài khoản bị khoá",
  lockedAccounts: "Tài khoản bị khoá",
  users: "Người dùng",
  usersActive: "Đang hoạt động",
  usersLocked: "Bị khoá",
  usersDisabled: "Vô hiệu hoá",
  roles: "Vai trò & quyền",
  roleCount: "Vai trò",
  viewAs: "Xem việc như một vai trò",
  viewAsHint: "Chỉ đổi trang này, menu và quyền giữ nguyên.",
  operations: "Kho & sản xuất",
  backToAdmin: "Về trang quản trị",
} as const;
