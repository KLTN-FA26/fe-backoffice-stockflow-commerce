/**
 * Nhãn cảnh báo / chặn bàn giao cả xe (docs 09 §4.2 bước 7–8, BR-04, BR-18; BE `DispatchController`). Thẻ mã vận đơn và đặt
 * xe hàng loạt từ file đã bỏ (XR-2, 10/12/2026) — mã chuyến là mã duy nhất của chuyến (BR-24).
 */

export const SHIPPING_WAYBILL_LABELS = {
  /* ── Cảnh báo khi bắt đầu xếp + chặn khi ký (09 §4.2 bước 7–8, BR-04, BR-18) ── */
  warnings: {
    title: "Có đơn trên xe chưa được phép đi",
    description:
      "Bàn giao sẽ bị từ chối cả xe cho tới khi từng đơn dưới đây được xử lý — hoặc gỡ lô của đơn đó khỏi xe.",
  },
  blocked: {
    title: "Cả xe bị từ chối bàn giao — có đơn chưa được phép đi",
    description:
      "Bàn giao là tất cả hoặc không. Xử lý từng đơn dưới đây rồi xác nhận lại, hoặc gỡ lô của đơn đó khỏi xe.",
    order: "Đơn",
    reason: "Lý do",
    unpaid: (amount: string) =>
      `Còn ${amount} đợt thanh toán trước khi giao chưa thu — Kế toán lập phiếu thu.`,
    unpaidBatch: (amount: string, seq: number) =>
      `Còn ${amount} đợt thanh toán trước khi giao chưa thu (đợt giao ${seq}) — Kế toán lập phiếu thu.`,
    onHold:
      "Đơn đang tạm giữ hoặc không ở trạng thái cho bàn giao — mở đơn xem lý do; Sale gỡ treo.",
    cancelled: "Đơn đã huỷ.",
    other: "Đơn không được phép bàn giao lúc này.",
    /** Lý do của cả xe (hợp đồng P2): chưa phân xe / tài xế không còn hợp lệ — BR-23. */
    notAssigned: "Chuyến chưa phân xe & tài xế — phân xe rồi in lại bộ chứng từ.",
    driverNotEligible:
      "Tài xế không còn hợp lệ (đã ngừng làm, lệch kho hoặc tài khoản bị khoá) — đổi tài xế rồi in lại bộ chứng từ.",
    batch: "đợt giao",
    /** Đường dẫn tới màn xử lý lý do (chỉ hiện khi người dùng có quyền vào màn đó). */
    linkCollectPayment: "Mở đợt thanh toán của đơn",
  },
} as const;
