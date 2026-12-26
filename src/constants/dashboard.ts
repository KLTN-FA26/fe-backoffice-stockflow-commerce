import type { OrderStatus } from "./statuses";

// Wire contract: backend develop — mọi widget tổng quan đọc API thật có sẵn; widget không có API BE thì không có trên
// trang chủ (vòng kiểm 3, S4: các widget mẫu kho cũ — lấy / đóng gói / di chuyển, chuyển kho, QC, giao lẻ — đã gỡ).
export const DASHBOARD_API = {
  orders: "/orders",
  receipts: "/goods-receipts",
  pickTasks: "/fulfillment/tasks",
} as const;

export const DASHBOARD_QUERY_KEYS = {
  count: "dashboard-count",
  salesWorkHome: "dashboard-sales-work-home",
} as const;

// Đếm bằng `totalElements` của một trang cỡ 1 (BE `Pages`: size tối thiểu 1).
export const DASHBOARD_LIMITS = {
  countPageSize: 1,
} as const;

// Trạng thái BE (giá trị enum) mỗi chỉ số đếm — không dùng nhãn Title Case của FE.
// OrderStatus.java: đơn đã đặt và chưa giao cho kho thực hiện, cộng đơn đang tạm giữ (ON_HOLD) —
// đơn giữ cũng cần người xử lý (quyết định 20/10). Soát luồng L10: IN_PRODUCTION là trạng thái cũ không đơn nào vào nữa;
// đơn đã gửi đơn sản xuất nằm ở AWAITING_STOCK.
export const DASHBOARD_ORDER_PENDING_STATUSES = [
  "PENDING_PAYMENT",
  "CONFIRMED",
  "AWAITING_STOCK",
  "READY_TO_FULFILL",
  "ON_HOLD",
] as const;
// Cùng danh sách trên dưới dạng giá trị `?status=` của màn đơn hàng (nhãn FE, `ORDER_STATUSES`), để
// tile mở đúng tập đơn nó đếm. Giữ cùng thứ tự với DASHBOARD_ORDER_PENDING_STATUSES (có test đối chiếu).
export const DASHBOARD_ORDER_PENDING_FILTER = [
  "Pending Payment",
  "Confirmed",
  "Awaiting Stock",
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
  unreadChats: "Hội thoại cần xem",
  installmentsOwing: "Đợt đã đến mốc, còn nợ",
  installmentsOverdue: "Đợt quá hạn",
  creditHolds: "Đơn & hợp đồng chờ duyệt công nợ",
} as const;

/**
 * Trang "Việc của bạn" theo hồ sơ công việc (HOP-DONG-API-1 §E2): mỗi hàng việc là MỘT lệnh đếm BE (`page=0&size=1` →
 * `totalElements`, hoặc trường có tên) với đúng bộ tham số mà danh sách nó mở gửi lên BE.
 */
export const WORK_QUEUE_API = {
  chatConversations: "/chat/conversations",
  /** Questions a colleague asked from a customer's chat (`side=ASSIGNED`: the caller is the one asked). */
  internalQuestions: "/chat/internal-requests",
  leads: "/leads",
  projectQuoteRequests: "/design-project-quote-requests",
  /** Lượt thiết kế khách gửi chờ Sale xem — BE tự lọc theo khách người gọi phụ trách / lo thay. */
  designSalesReviews: "/design-sales-reviews",
  quotes: "/quotes",
  /** HOP-DONG-API-A §3: thời gian chờ của các hàng, báo giá chưa trả lời, yêu cầu xin giá đang chờ bên trong. */
  salesWorkHome: "/sales/work-home",
  salesContracts: "/sales-contracts",
  productionProgress: "/production-progress",
  cancellationRequests: "/orders/cancellation-requests",
  deliveryFailureCount: "/orders/delivery-failures/count",
  /** P7: thẻ "Giao thiếu N thùng" — danh sách không phân trang (`items`). */
  shortfallCards: "/orders/shortfall-cards",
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
  // Kho và sản xuất (bố cục "Tất cả chức năng" của người không quản trị) — chỉ danh sách có màn lọc đúng tham số
  goodsReceipts: "/goods-receipts",
  returnReceipts: "/goods-receipts/returns",
  stockAdjustments: "/inventory/adjustments",
  shipments: "/fulfillment/shipments",
  loads: "/fulfillment/loads",
  productionOrders: "/production-orders",
  designReviewRounds: "/design-review-rounds",
  /** Soát luồng L5: đợt giao thiếu hàng chưa có đơn sản xuất phủ (`total`, `awaitingShippingWarehouse`). */
  shortBatches: "/production-schedule/short-batches",
  /** Soát luồng L7: đợt giao giữ đủ thùng, kho xuất kho được ngay (`total`). */
  releasableBatches: "/orders/releasable-batches",
  /** Soát luồng L4 (BE-API): danh sách đơn — hàng "Đơn đã xác nhận, cần chọn kho xuất" của Sale. */
  orders: "/orders",
  /** Đợt báo giá theo giá vốn (BE PR #680; yêu cầu xin giá 18/12): yêu cầu, giá vốn, bộ khuôn — trang cỡ 1. */
  pricingRequests: "/pricing-requests",
  costSheets: "/cost-sheets",
  plateSets: "/plate-sets",
  /** HOP-DONG-API-L6 §D, §E: phí do Kế toán nhập — danh sách không phân trang (`limit` ≤ 200), đếm số phần tử. */
  redeliveryFeesPending: "/orders/delivery-failures/fees-pending",
  redeliveryRefundsOwed: "/orders/delivery-failures/refunds-owed",
  addressSurchargesPending: "/orders/address-changes/surcharges-pending",
} as const;

/** Trang chủ quản trị: đếm người dùng theo trạng thái (trang cỡ 1) và số vai trò (danh sách không phân trang). */
export const ADMIN_HOME_API = {
  users: "/identity/users",
  roles: "/identity/roles",
} as const;

export const WORK_QUEUE_LIMITS = {
  /** "Sắp hết hạn" = hiệu lực còn ≤ chừng này ngày (KE-HOACH §2.3, ghi rõ trên nhãn hàng). */
  expiringWithinDays: 3,
  /**
   * "Giá vốn sắp hết hạn": bảng giá vốn còn hiệu lực, hết hạn trong ≤ chừng này ngày — mặc định BE của
   * `pricing_policy.cost_expiry_notice_days` (V20270420000100), ghi rõ trên nhãn hàng.
   */
  costSheetExpiringDays: 7,
  /** "Khuôn sắp hết hạn": mặc định BE của `plate_setting.expiry_notice_days` (V20270420000800), ghi rõ trên nhãn hàng. */
  plateSetExpiringDays: 30,
  /** Danh sách không phân trang đếm bằng số phần tử: xin trọn trần BE (`limit` ≤ 200). */
  unpagedListLimit: 200,
} as const;

export { ADMIN_HOME_LABELS, WORK_QUEUE_LABELS } from "./labels-work-queue";
