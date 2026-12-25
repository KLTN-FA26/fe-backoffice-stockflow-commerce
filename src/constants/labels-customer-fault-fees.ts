/**
 * Phí của khách do Kế toán nhập (quyết định chủ dự án 18/12/2026, HOP-DONG-API-L6 §D, §E): phí giao lại của quyết định
 * giao lại do lỗi khách và phụ phí đổi địa chỉ sau khi ký. Sale không nhập số tiền; Kế toán nhập một lần, chưa thuế GTGT,
 * 0 được. Câu lỗi lấy theo mã BE (bundle vi).
 */

export const CUSTOMER_FAULT_FEE_LABELS = {
  /** BE `limit` mặc định 50, tối đa 200. */
  limit: 200,
  amountMaxDigits: 12,
  amount: "Số tiền (chưa thuế GTGT)",
  amountRequired: "Nhập số tiền (0 được).",
  amountInvalid: "Nhập số nguyên VND ≥ 0.",
  enter: "Nhập phí",
  submit: "Ghi phí",
  pending: "Chờ Kế toán nhập phí",
  success: "Đã ghi phí",
  /** A fee above 0 is an installment of the order from the moment it is entered. */
  openInstallments: "Đợt thanh toán của đơn →",
  failedTitle: "Không ghi được phí",
  searchChip: "Tìm kiếm chính",
  noMatch: "Không có dòng nào khớp từ khoá.",
  caption: (count: number) => `Hiển thị ${count} / ${count}`,
  filteredCaption: (shown: number, total: number) => `Hiển thị ${shown} / ${total}`,
  redelivery: {
    title: "Phí giao lại chờ nhập",
    search: "Tìm theo mã đơn, khách hoặc lô giao",
    dialogTitle: (order: string) => `Phí giao lại · ${order}`,
    columns: {
      order: "Đơn hàng",
      customer: "Khách hàng",
      shipment: "Lô giao",
      decision: "Quyết định",
      decidedAt: "Ghi lúc",
      action: "Thao tác",
    },
    empty: {
      title: "Không có phí giao lại chờ nhập",
      description: "Sẽ có khi quyết định giao lại do lỗi khách.",
    },
  },
  address: {
    title: "Phụ phí đổi địa chỉ chờ nhập",
    search: "Tìm theo mã đơn, địa chỉ mới hoặc ghi chú",
    dialogTitle: (order: string) => `Phụ phí đổi địa chỉ · ${order}`,
    columns: {
      order: "Đơn hàng",
      change: "Địa chỉ mới",
      note: "Ghi chú",
      changedAt: "Đổi lúc",
      action: "Thao tác",
    },
    empty: {
      title: "Không có phụ phí chờ nhập",
      description: "Sẽ có khi khách đổi địa chỉ sau khi ký.",
    },
  },
  errors: {
    DELIVERY_FAILURE_FEE_NOT_EXPECTED:
      "Quyết định này không có phí giao lại. Danh sách đã tải lại.",
    DELIVERY_FAILURE_FEE_ALREADY_ENTERED: "Phí đã được nhập. Danh sách đã tải lại.",
    DELIVERY_FAILURE_INVALID_TRANSITION: "Quyết định đã rút. Danh sách đã tải lại.",
    DELIVERY_FAILURE_CASE_NOT_FOUND: "Ca không còn. Danh sách đã tải lại.",
    DELIVERY_FAILURE_FEE_NOT_IN_CONTRACT: "Hợp đồng không có điều khoản phí giao lại.",
    ORDER_ADDRESS_CHANGE_SURCHARGE_NOT_EXPECTED:
      "Lần đổi này trước khi ký, không có phụ phí. Danh sách đã tải lại.",
    ORDER_ADDRESS_CHANGE_SURCHARGE_ALREADY_ENTERED: "Phụ phí đã được nhập. Danh sách đã tải lại.",
    ORDER_FEE_ENTRY_ORDER_CANCELLED: "Đơn đã hủy, không nhập phí. Danh sách đã tải lại.",
    CONTRACT_FEE_ITEMS_EXHAUSTED: "Hợp đồng đã hết số khoản phí được thêm.",
    NOT_FOUND: "Không còn mục này. Danh sách đã tải lại.",
    OPTIMISTIC_LOCK: "Dữ liệu vừa đổi, đã tải lại.",
    FORBIDDEN: "Bạn không có quyền nhập phí này.",
  },
  /** Mã khiến danh sách cần tải lại (đóng hộp thoại). */
  staleCodes: [
    "DELIVERY_FAILURE_FEE_NOT_EXPECTED",
    "DELIVERY_FAILURE_FEE_ALREADY_ENTERED",
    "DELIVERY_FAILURE_INVALID_TRANSITION",
    "DELIVERY_FAILURE_CASE_NOT_FOUND",
    "ORDER_ADDRESS_CHANGE_SURCHARGE_NOT_EXPECTED",
    "ORDER_ADDRESS_CHANGE_SURCHARGE_ALREADY_ENTERED",
    "ORDER_FEE_ENTRY_ORDER_CANCELLED",
    "NOT_FOUND",
    "OPTIMISTIC_LOCK",
  ],
} as const;
