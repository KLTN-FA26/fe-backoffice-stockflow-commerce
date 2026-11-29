/** Hàng chờ duyệt lịch thanh toán mặc định (HOP-DONG-API-1 §E4, S-3) — chữ hiển thị. */
export const PAYMENT_SCHEDULE_QUEUE_LABELS = {
  pageTitle: "Lịch thanh toán chờ duyệt",
  noun: "lịch thanh toán",
  awaiting: "Chờ duyệt",
  configured: "Đã duyệt / không cần duyệt",
  viewGroup: "Lọc lịch thanh toán",
  columns: {
    customer: "Khách hàng",
    salesOwner: "Sale phụ trách",
    setBy: "Người đặt",
    setAt: "Đặt lúc",
    afterDelivery: "Phần trả sau giao",
    action: "Thao tác",
  },
  noOwner: "Chưa có Sale",
  open: "Mở lịch của khách",
  emptyTitle: "Không có lịch chờ duyệt",
  emptyDescription:
    "Lịch thanh toán có đợt trả sau giao do Sale đề xuất sẽ hiện ở đây, cũ nhất trước.",
  copy: {
    pageTitle: "Lịch thanh toán chờ duyệt",
    notFoundTitle: "Không tìm thấy trang",
    notFoundDescription: "Đường dẫn không đúng. Quay lại hàng chờ lịch thanh toán.",
    forbiddenDescription: "Tài khoản của bạn chưa được cấp quyền duyệt lịch thanh toán của khách.",
    noReadDescription: "Bạn được mở trang nhưng chưa có quyền xem lịch thanh toán của khách.",
  },
} as const;

/** Cỡ trang của hàng chờ (sở thích theo trình duyệt, `usePagedList`). */
export const PAYMENT_SCHEDULE_QUEUE_STORAGE_KEY = "stockflow:admin:payment-schedules:config";
