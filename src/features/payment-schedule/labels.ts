/** Hàng chờ duyệt lịch thanh toán mặc định (HOP-DONG-API-1 §E4, S-3) — chữ hiển thị. */
export const PAYMENT_SCHEDULE_QUEUE_LABELS = {
  pageTitle: "Lịch thanh toán chờ duyệt",
  noun: "lịch thanh toán",
  all: "Tất cả",
  awaiting: "Chờ duyệt",
  configured: "Đã duyệt / không cần duyệt",
  viewGroup: "Lọc lịch thanh toán",
  /** Where one schedule stands: the tab "Đã duyệt / không cần duyệt" holds two kinds. */
  approval: {
    awaiting: "Chờ duyệt",
    approved: "Đã duyệt",
    notNeeded: "Không cần duyệt",
  },
  columns: {
    customer: "Khách hàng",
    status: "Trạng thái",
    afterDelivery: "Phần trả sau giao",
    salesOwner: "Sale phụ trách",
    setAt: "Đặt lúc",
  },
  noOwner: "Chưa có Sale",
  empty: {
    all: {
      title: "Chưa có lịch thanh toán",
      description: "Sẽ có khi khách đã đặt lịch thanh toán.",
    },
    awaiting: {
      title: "Không có lịch chờ duyệt",
      description: "Sẽ có khi Sale đề xuất lịch trả sau khi giao.",
    },
    configured: {
      title: "Chưa có lịch đã duyệt",
      description: "Lịch đã duyệt hoặc không cần duyệt sẽ hiện ở đây.",
    },
  },
  copy: {
    pageTitle: "Lịch thanh toán chờ duyệt",
    notFoundTitle: "Không tìm thấy trang",
    notFoundDescription: "Đường dẫn không đúng. Quay lại hàng chờ lịch thanh toán.",
    forbiddenDescription: "Tài khoản của bạn chưa được cấp quyền duyệt lịch thanh toán của khách.",
    noReadDescription: "Bạn được mở trang nhưng chưa có quyền xem lịch thanh toán của khách.",
  },
} as const;
