/**
 * Tab chứng từ liên quan trên trang khách (HOP-DONG-API-B §B5): dự án thiết kế, yêu cầu báo giá, yêu cầu xin giá, hợp
 * đồng — mỗi bảng lọc theo `customerId`, chỉ đọc, mỗi dòng mở trang của nó.
 */
const shared = {
  retry: "Thử lại",
  total: (count: number, noun: string) => `${count} ${noun}`,
} as const;

export const CUSTOMER_RELATED_LABELS = {
  projects: {
    ...shared,
    tab: "Dự án",
    noun: "dự án",
    empty: "Khách chưa có dự án",
    emptyHint: "Dự án thiết kế của khách hiện ở đây.",
    loadError: "Không tải được dự án của khách.",
    col: {
      name: "Dự án",
      designs: "Thiết kế đã duyệt",
      status: "Trạng thái",
    },
    defaultProject: "Mặc định",
    status: { ACTIVE: "Đang dùng", ARCHIVED: "Lưu trữ" } as Readonly<Record<string, string>>,
    openRequests: "Xem yêu cầu báo giá",
    actionsOf: (name: string) => `Thao tác — dự án ${name}`,
  },
  quoteRequests: {
    ...shared,
    tab: "Yêu cầu báo giá",
    noun: "yêu cầu",
    empty: "Khách chưa có yêu cầu báo giá",
    emptyHint: "Yêu cầu báo giá theo dự án hiện ở đây.",
    openList: "Mở danh sách yêu cầu của khách",
    loadError: "Không tải được yêu cầu báo giá của khách.",
    view: "Xem chi tiết",
    actionsOf: (name: string) => `Thao tác — yêu cầu ${name}`,
  },
  pricingRequests: {
    ...shared,
    tab: "Yêu cầu xin giá",
    noun: "yêu cầu",
    empty: "Khách chưa có yêu cầu xin giá",
    emptyHint: "Yêu cầu xin giá của khách hiện ở đây.",
    loadError: "Không tải được yêu cầu xin giá của khách.",
  },
  contracts: {
    ...shared,
    tab: "Hợp đồng",
    noun: "hợp đồng",
    empty: "Khách chưa có hợp đồng",
    emptyHint: "Hợp đồng lập cho đơn của khách hiện ở đây.",
    loadError: "Không tải được hợp đồng của khách.",
  },
} as const;
