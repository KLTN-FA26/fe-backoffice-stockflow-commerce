export const CONTRACT_ACTION_LABELS = {
  send: "Gửi hợp đồng",
  sendTitle: "Gửi hợp đồng cho khách?",
  sendDescription: "Đơn sang Chờ ký hợp đồng.",
  reviewTitle: "Gửi hợp đồng cho Kế toán duyệt?",
  reviewConfirm: "Gửi Kế toán duyệt",
  reviewDescription: (warning: string) =>
    `${warning} Hợp đồng chưa tới khách cho tới khi Kế toán duyệt; trong lúc chờ không sửa được.`,
  waitingReview: "Hợp đồng chưa được gửi: đang chờ Kế toán duyệt tín dụng.",
  sent: "Đã gửi hợp đồng cho khách.",
  cancel: "Huỷ hợp đồng",
  cancelTitle: "Huỷ hợp đồng?",
  cancelDescription: "Đơn về Nháp để lập hợp đồng mới.",
  cancelReason: "Lý do huỷ",
  sign: "Ghi nhận đã ký",
  edit: "Sửa",
  downloadSent: "Tải hợp đồng đã gửi",
  downloadSigned: "Tải bản đã ký",
  /** Tên của nút mũi tên cạnh nút chính. */
  more: "Thao tác khác với hợp đồng",
} as const;
export const CONTRACT_CANCEL_REASON_MAX = 500;
