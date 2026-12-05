/** Hàng chờ duyệt lịch thanh toán mặc định (HOP-DONG-API-1 §E4, S-3) — chữ hiển thị. */
export const PAYMENT_SCHEDULE_QUEUE_LABELS = {
  pageTitle: "Lịch thanh toán chờ duyệt",
  noun: "lịch thanh toán",
  all: "Tất cả",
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
  empty: {
    all: {
      title: "Chưa có lịch thanh toán",
      description: "Lịch thanh toán của khách sẽ hiện ở đây khi có khách đã đặt lịch.",
    },
    awaiting: {
      title: "Không có lịch chờ duyệt",
      description:
        "Lịch thanh toán có đợt trả sau giao do Sale đề xuất sẽ hiện ở đây, lịch mới đổi lên trước.",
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
