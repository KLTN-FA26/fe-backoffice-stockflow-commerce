/** Shared in-app inbox (BE SCRUM-147, PR #102). */
export const NOTIFICATION_API = {
  inbox: "/notifications/me",
  unreadCount: "/notifications/me/unread-count",
  markRead: (id: string) => `/notifications/me/${encodeURIComponent(id)}/read`,
  markAllRead: "/notifications/me/read-all",
} as const;

export const NOTIFICATION_SEVERITIES = ["INFO", "WARN", "CRITICAL"] as const;

export const NOTIFICATION_CONFIG = {
  pageSize: 10,
  pollingMs: 30_000,
  // BE stores short system links (route + a code + a UUID); anything longer is not one of them.
  maxLinkLength: 2048,
} as const;

export const NOTIFICATION_LABELS = {
  trigger: "Thông báo",
  title: "Thông báo",
  markAllRead: "Đánh dấu tất cả đã đọc",
  unreadOnly: "Chưa đọc",
  all: "Tất cả",
  empty: "Bạn chưa có thông báo nào.",
  emptyUnread: "Bạn đã đọc hết thông báo.",
  loading: "Đang tải thông báo…",
  retry: "Thử lại",
  error: "Không tải được thông báo.",
  updateError: "Không cập nhật được thông báo.",
  previous: "Mới hơn",
  next: "Cũ hơn",
  page: (page: number, total: number) => `Trang ${page}/${total}`,
  unreadBadge: (count: number) => `${count} thông báo chưa đọc`,
  severity: { INFO: "Thông tin", WARN: "Cảnh báo", CRITICAL: "Khẩn cấp" },
} as const;

/**
 * Soát luồng 03/12 (BE-API L4–L7): nhãn nhóm của thông báo tay đôi trên đơn — `SALES_FOLLOW_UP` (việc của Sale trên
 * đơn), `ORDER_FLOW` (đơn đã xác nhận cần Điều phối chọn kho xuất — owner 21/12; đợt thiếu hàng cần lập đơn sản xuất;
 * đợt đủ hàng chờ xuất kho).
 */
export const ORDER_NOTIFICATION_CATEGORY_LABELS: Readonly<Record<string, string>> = {
  QUOTE_MERGE_ASK: "Yêu cầu gộp báo giá",
  PRINT_SAMPLE: "Phản hồi mẫu in",
  SALES_FOLLOW_UP: "Đơn hàng · việc của Sale",
  ORDER_FLOW: "Đơn hàng · việc tiếp theo",
  // Đợt báo giá theo giá vốn (BE PR #680): `CostNotificationListener` (link /admin/cost-sheets/pricing-requests/{id}, /admin/cost-sheets[/{id}],
  // /admin/quotes), `PlateNotificationListener` (/admin/plate-sets/{id}, /admin/quotes, /admin/orders/{id}),
  // `OrderFlowSalesNotificationListener` (/admin/orders/{id})
  COST: "Giá vốn",
  PLATE: "Bộ khuôn",
  ORDER_PROGRESS: "Tiến độ đơn",
  // Yêu cầu xin giá (HOP-DONG-API 18/12 §13): loại thông báo nằm ở `category` (BE `PricingRequestNotificationListener`)
  PRICING_REQUEST_FORWARDED: "Chờ xác nhận đáp ứng",
  PRICING_REQUEST_ROUTED: "Chờ giá vốn",
  PRICING_REQUEST_COSTED: "Đã có giá vốn",
  PRICING_REQUEST_RETURNED: "Yêu cầu bị trả",
  PRICING_REQUEST_DUE_SOON: "Sắp quá hạn",
  PRICING_REQUEST_OVERDUE: "Quá hạn",
  // Thông báo của báo giá (`QuoteNotificationListener`, duyệt giá, hết hiệu lực…): nhóm chung khi không biết loại riêng
  QUOTE: "Báo giá",
};

/**
 * Theo dõi báo giá (HOP-DONG-API-A §2): loại đọc từ `dedupeKey` (`quote:{id}:expiring:r<n>`, `quote:{id}:expired:r<n>`,
 * `quote-unanswered:{id}:r<n>`, `quote-unanswered-again:{id}:r<n>`). Thiếu khoá (BE develop chưa trả) thì chỉ hiện
 * nhóm: `QUOTE` → "Báo giá"; `SALES_FOLLOW_UP` mà nguồn là báo giá → `QUOTE_SALES_FOLLOW_UP_LABEL` (cùng nhóm còn có
 * báo giá bổ sung chặn ký, nên không đoán "chưa trả lời").
 */
export const QUOTE_FOLLOW_UP_NOTICE_LABELS = {
  expiring: "Báo giá sắp hết hiệu lực",
  expired: "Báo giá đã hết hiệu lực",
  unanswered: "Báo giá chưa trả lời",
  unansweredAgain: "Báo giá chưa trả lời · nhắc lại",
} as const;

export const QUOTE_SALES_FOLLOW_UP_LABEL = "Báo giá · việc của Sale";
