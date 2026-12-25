/** Nhãn bảng báo giá trên trang khách (UI/UX bo-30). */
export const CUSTOMER_DOCUMENTS_COPY = {
  quotes: {
    noun: "báo giá",
    number: "Số báo giá",
    status: "Trạng thái",
    total: "Tổng có thuế",
    validUntil: "Hiệu lực đến",
    order: "Đơn",
    createdAt: "Ngày tạo",
    empty: "Khách chưa có báo giá",
    emptyHint: "Báo giá lập cho khách sẽ hiện ở đây.",
    openList: "Mở danh sách báo giá của khách",
    loadError: "Không tải được báo giá của khách.",
  },
  revision: (n: number) => `bản ${n}`,
  retry: "Thử lại",
  total: (count: number, noun: string) => `${count} ${noun}`,
} as const;
