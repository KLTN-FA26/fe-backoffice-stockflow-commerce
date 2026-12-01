import { FREIGHT_API } from "./freight";

import type { OrderStatus } from "./statuses";

// Wire contract: backend develop — mọi widget tổng quan đọc API thật có sẵn; không có API thì không
// hiện ở chế độ nối BE (xem `MockDashboardPanels`).
export const DASHBOARD_API = {
  orders: "/orders",
  receipts: "/goods-receipts",
  pickTasks: "/fulfillment/tasks",
} as const;

export const DASHBOARD_QUERY_KEYS = {
  count: "dashboard-count",
} as const;

// Đếm bằng `totalElements` của một trang cỡ 1 (BE `Pages`: size tối thiểu 1).
export const DASHBOARD_LIMITS = {
  countPageSize: 1,
} as const;

// Trạng thái BE (giá trị enum) mỗi chỉ số đếm — không dùng nhãn Title Case của FE.
// OrderStatus.java: đơn đã đặt và chưa giao cho kho thực hiện, cộng đơn đang tạm giữ (ON_HOLD) —
// đơn giữ cũng cần người xử lý (quyết định 20/10).
export const DASHBOARD_ORDER_PENDING_STATUSES = [
  "PENDING_PAYMENT",
  "CONFIRMED",
  "IN_PRODUCTION",
  "READY_TO_FULFILL",
  "ON_HOLD",
] as const;
// Cùng danh sách trên dưới dạng giá trị `?status=` của màn đơn hàng (nhãn FE, `ORDER_STATUSES`), để
// tile mở đúng tập đơn nó đếm. Giữ cùng thứ tự với DASHBOARD_ORDER_PENDING_STATUSES (có test đối chiếu).
export const DASHBOARD_ORDER_PENDING_FILTER = [
  "Pending Payment",
  "Confirmed",
  "In Production",
  "Ready to Fulfill",
  "On Hold",
] as const satisfies readonly OrderStatus[];
// GoodsReceiptStatus.java / docs 03 §5: còn đang xử lý (chưa CLOSED / CANCELLED). BE đã bỏ IN_QC (2b) — gửi mã
// đó thì BE trả 400 khi bind enum.
export const DASHBOARD_RECEIPT_PROCESSING_STATUSES = [
  "DRAFT",
  "PENDING_APPROVAL",
  "CONFIRMED",
  "IN_PUTAWAY",
] as const;
// PickStatus.java: task lấy hàng chưa xong. BE lọc `status` một giá trị mỗi lần → đếm từng trạng thái rồi cộng.
export const DASHBOARD_PICK_OPEN_STATUSES = ["PENDING", "PICKING"] as const;
export const DASHBOARD_LABELS = {
  // Trang chủ back-office là danh sách việc của người đăng nhập (HOP-DONG-API-1 §E1, cùng nhãn menu `NAV_ITEM_LABELS.home`)
  title: "Việc của bạn",
  subtitle: "Theo dõi vận hành kho, đơn hàng và tồn kho.",
  ordersPending: "Đơn chờ xử lý",
  receiptsProcessing: "Phiếu nhận đang xử lý",
  picksOpen: "Nhiệm vụ lấy hàng đang mở",
  loading: "…",
  unavailable: "—",
  unavailableHint: "Không tải được",
  retry: "Thử lại",
  permissionsError: "Không tải được quyền truy cập nên chưa hiện được số liệu.",
} as const;

/**
 * Bảng điều khiển theo vai trò (L-12): ô "việc của bạn" của Sale và Kế toán, đọc API danh sách sẵn có. Mỗi ô gate theo
 * quyền của chính endpoint (+ quyền xác định vai trò nếu cần) — không bịa số khi thiếu API.
 */
export const ROLE_DASHBOARD_API = {
  designQuoteRequests: "/design-quote-requests",
  projectQuoteRequests: "/design-project-quote-requests",
  quotes: "/quotes",
  installments: "/installments",
  creditHolds: "/orders/credit-holds",
} as const;

export const ROLE_DASHBOARD_LIMITS = {
  /** "Sắp hết hạn" = hiệu lực còn ≤ chừng này ngày (L-12). */
  expiringWithinDays: 3,
} as const;

export const ROLE_DASHBOARD_LABELS = {
  title: "Việc của bạn",
  newQuoteRequests: "Yêu cầu báo giá mới",
  expiringQuotes: "Báo giá sắp hết hạn (≤ 3 ngày)",
  unreadChats: "Tin chat chưa đọc",
  installmentsOwing: "Đợt đến hạn chưa thu",
  installmentsOverdue: "Đợt quá hạn",
  creditHolds: "Đơn chờ duyệt công nợ",
} as const;

/**
 * Trang "Việc của bạn" theo hồ sơ công việc (HOP-DONG-API-1 §E2): mỗi hàng việc là MỘT lệnh đếm BE (`page=0&size=1` →
 * `totalElements`, hoặc trường có tên) với đúng bộ tham số mà danh sách nó mở gửi lên BE.
 */
export const WORK_QUEUE_API = {
  chatConversations: "/chat/conversations",
  leads: "/leads",
  designQuoteRequests: "/design-quote-requests",
  projectQuoteRequests: "/design-project-quote-requests",
  quotes: "/quotes",
  salesContracts: "/sales-contracts",
  productionProgress: "/production-progress",
  cancellationRequests: "/orders/cancellation-requests",
  deliveryFailureCount: "/orders/delivery-failures/count",
  returns: "/returns",
  installments: "/installments",
  einvoices: "/einvoices",
  products: "/products",
  customers: "/customers",
  ownerChangeRequests: "/sales-owner-change-requests",
  bankTransactions: "/bank-transactions",
  contractCreditReviews: "/orders/contract-credit-reviews",
  creditHolds: "/orders/credit-holds",
  creditRequests: "/credit-requests",
  paymentScheduleQueue: "/customers/payment-schedules",
  refunds: "/refunds",
  /** VC-12: yêu cầu duyệt giá xe vượt ngân sách — cùng endpoint với hàng chờ `features/freight-overrun`. */
  freightOverrunReviews: FREIGHT_API.overrunReviews,
} as const;

export const WORK_QUEUE_LIMITS = {
  /** "Sắp hết hạn" = hiệu lực còn ≤ chừng này ngày (KE-HOACH §2.3, ghi rõ trên nhãn hàng). */
  expiringWithinDays: 3,
} as const;

export const WORK_QUEUE_LABELS = {
  updatedAt: (time: string) => `Cập nhật lúc ${time}`,
  empty: "Không có việc cần xử lý",
  error: "Không tải được số liệu",
  retry: "Thử lại",
  loading: "Đang tải",
  /** Tên truy cập của hàng việc: nhãn + số đếm (hoặc "Đang tải") — link không giấu số với trình đọc màn hình. */
  openList: (label: string, count: string) => `Mở danh sách: ${label}, ${count}`,
  cards: {
    // Kinh doanh
    waitingCustomers: "Khách đang chờ trả lời",
    leadsToContact: "Lead cần liên hệ",
    quoteRequests: "Yêu cầu báo giá",
    quotesToContinue: "Báo giá cần tiếp tục",
    contractsToFollow: "Hợp đồng cần theo dõi",
    samplesProgress: "Mẫu và tiến độ",
    afterSales: "Sau bán",
    collectionReminders: "Nhắc thu và hồ sơ",
    // Quản lý kinh doanh
    awaitingApproval: "Chờ bạn duyệt",
    needsAssignment: "Cần phân công",
    serviceQuality: "Chất lượng phục vụ",
    ordersAtRisk: "Đơn có rủi ro",
    // Kế toán
    unmatchedMoney: "Tiền về chưa gán",
    installmentsToCollect: "Đợt cần thu",
    creditReview: "Duyệt công nợ",
    creditAndSchedules: "Hạn mức và lịch mặc định",
    invoicesToHandle: "Hoá đơn cần xử lý",
    refundsReturns: "Hoàn tiền và trả hàng",
  },
  rows: {
    awaitingReplyConversations: "Hội thoại có tin khách chưa đọc",
    assignedLeads: "Lead đã giao, chưa liên hệ",
    singleReady: "Đơn lẻ sẵn sàng báo giá",
    projectReady: "Dự án sẵn sàng báo giá",
    singleWaitingDesign: "Đơn lẻ chờ thiết kế",
    projectWaitingDesign: "Dự án chờ thiết kế",
    quoteChangesRequested: "Khách yêu cầu sửa",
    quoteAccepted: "Khách đã chấp nhận",
    quoteExpiring: "Sắp hết hạn (≤ 3 ngày)",
    contractDraftRejected: "Nháp bị trả lại",
    contractAwaitingCustomer: "Chờ khách ký",
    contractAwaitingCompany: "Chờ công ty ký",
    samplesAwaitingCustomer: "Mẫu chờ khách duyệt",
    ordersWithDelayAlert: "Đơn có cảnh báo trễ",
    cancellationsPending: "Yêu cầu huỷ chờ xử lý",
    deliveriesToDecide: "Giao hàng cần quyết định",
    // D58 §2.I: ca chờ quyết đã quá hạn khách trả lời — Sale gửi thông báo rồi chấm dứt (`NOTICE`)
    deliveriesOverdue: "Hàng hoàn quá hạn trả lời",
    returnsOpen: "Trả hàng đang mở",
    installmentsOwing: "Đợt đến hạn còn thiếu",
    installmentsOverdue: "Trong đó quá hạn",
    invoicesBuyerIncomplete: "Hoá đơn thiếu thông tin bên mua",
    invoicesEmailMissing: "Hoá đơn thiếu e-mail người nhận",
    priceReviewPending: "Giá chờ duyệt",
    termsReviewPending: "Điều khoản chờ duyệt",
    companySignaturePending: "Công ty cần ký",
    productsPendingApproval: "Sản phẩm chờ duyệt",
    customersNeedAssignment: "Khách cần giao Sale",
    customersUnassigned: "Khách chưa có Sale",
    newLeads: "Lead mới",
    ownerChangeRequests: "Yêu cầu đổi Sale",
    chatsOverdue: "Hội thoại quá hạn phản hồi",
    chatsUnassigned: "Hội thoại chưa có người nhận",
    chatsEscalated: "Hội thoại được chuyển cấp",
    bankReceived: "Giao dịch chờ gán",
    bankNeedsReview: "Giao dịch cần kiểm tra",
    contractCreditReviews: "Hợp đồng chờ duyệt công nợ",
    creditHolds: "Đơn treo vì công nợ",
    creditRequestsPending: "Đề nghị hạn mức chờ duyệt",
    paymentSchedulesAwaiting: "Lịch thanh toán chờ duyệt",
    invoicesDraft: "Hoá đơn nháp chờ phát hành",
    invoicesRejected: "Hoá đơn bị từ chối",
    invoicesSubmitting: "Hoá đơn đang gửi, chưa rõ kết quả",
    refundsOutstanding: "Hồ sơ còn phải hoàn tiền",
    returnsSettlementPending: "Trả hàng chờ quyết toán",
    returnsVatAdjustment: "Trả hàng cần điều chỉnh VAT",
    freightOverrunPending: "Chuyến xe chờ duyệt vượt ngân sách",
  },
} as const;
