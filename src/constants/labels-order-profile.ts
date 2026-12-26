import { CARTON_CHECK_UI_LABELS } from "./labels-carton-check";

/**
 * Khung hồ sơ đầu trang đơn: đơn trị giá bao nhiêu, đã thu bao nhiêu, đợt nào giao tới, và các chứng từ của chính đơn đó
 * (báo giá nguồn, hợp đồng), để không phải mở từng tab mới biết. Tên các số tiền: `ORDER_FINANCE_LABELS`.
 */
export const ORDER_PROFILE_LABELS = {
  frame: "Hồ sơ đơn hàng",
  lifecycle: "Vòng đời đơn hàng",
  placed: (at: string) => `Đặt ${at}`,
  closedOut: (amount: string) => `Sau khi đóng phần còn lại ${amount}`,
  collected: "Đã thu",
  collectedInFull: "Đã thu đủ",
  remaining: (amount: string) => `Còn ${amount}`,
  /** Chỉ các đợt quá hạn, không phải cả phần còn lại; số ngày là của đợt trễ nhất. */
  overdue: (days: number) => `Có đợt quá hạn ${days} ngày`,
  nextDelivery: "Đợt giao tới",
  batchOf: (seq: number, count: number) => `Đợt ${seq}/${count}`,
  warehouse: "Kho xuất",
  warehouseChosen: "Đã chọn kho xuất",
  warehouseNone: "Chưa chọn kho xuất",
  recipient: "Người nhận",
  quote: "Báo giá",
  openQuote: "Mở báo giá",
  contract: "Hợp đồng",
  address: "Địa chỉ giao",
  released: "Xuất kho",
  checked: CARTON_CHECK_UI_LABELS.checkedAt,
  handedOver: "Bàn giao vận chuyển",
  delivered: "Đã giao",
  completed: "Hoàn tất",
  closed: "Đã đóng sổ",
  deliveryFailed: "Giao thất bại",
  unknownReason: "Không rõ",
  empty: "—",
  /** Tải lỗi không được trông như chưa có gì. */
  failed: "Không tải được",
} as const;
