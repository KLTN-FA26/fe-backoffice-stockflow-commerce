/**
 * Chứng từ của một khách trên trang khách (HOP-DONG-API-B §B5): mỗi bảng lọc theo `customerId`, chỉ đọc, mỗi dòng mở trang
 * của nó. `title` có ở bảng đứng chung thẻ với bảng khác.
 */
const shared = {
  retry: "Thử lại",
  total: (count: number, noun: string) => `${count} ${noun}`,
} as const;

export const CUSTOMER_RELATED_LABELS = {
  orders: {
    ...shared,
    noun: "đơn",
    empty: "Khách chưa có đơn",
    emptyHint: "Đơn tạo từ báo giá đã chấp nhận sẽ hiện ở đây.",
    openList: "Mở danh sách đơn của khách",
    loadError: "Không tải được đơn của khách.",
  },
  contracts: {
    ...shared,
    noun: "hợp đồng",
    empty: "Khách chưa có hợp đồng",
    emptyHint: "Hợp đồng lập cho đơn của khách hiện ở đây.",
    loadError: "Không tải được hợp đồng của khách.",
  },
  quoteRequests: {
    ...shared,
    title: "Khách xin báo giá",
    noun: "yêu cầu",
    empty: "Khách chưa có yêu cầu báo giá",
    openList: "Xem tất cả",
    loadError: "Không tải được yêu cầu báo giá của khách.",
  },
  pricingRequests: {
    ...shared,
    title: "Yêu cầu xin giá",
    noun: "yêu cầu",
    empty: "Khách chưa có yêu cầu xin giá",
    loadError: "Không tải được yêu cầu xin giá của khách.",
  },
  projects: {
    title: "Dự án",
    empty: "Khách chưa có dự án",
    loadError: "Không tải được dự án của khách.",
    col: {
      name: "Dự án",
      designs: "Thiết kế đã duyệt",
      status: "Trạng thái",
    },
    defaultProject: "Mặc định",
    status: { ACTIVE: "Đang dùng", ARCHIVED: "Lưu trữ" } as Readonly<Record<string, string>>,
  },
  installments: {
    ...shared,
    title: "Đợt còn nợ",
    noun: "đợt",
    empty: "Khách không còn đợt nào đã đến mốc mà chưa trả đủ",
    openList: "Mọi đợt của khách",
    invoices: "Hoá đơn của khách",
    loadError: "Không tải được các đợt của khách.",
  },
} as const;
