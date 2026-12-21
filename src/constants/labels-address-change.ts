/**
 * Words of the address change after signing (HOP-DONG-API-2 §C3 AC1–AC3, E-BO6; QUYET-DINH C3): the change needs the
 * customer's consent (a file or one of their chat messages) and a note; the surcharge is entered later by the Accountant
 * (HOP-DONG-API-L6 §E). A DRAFT order keeps the plain form (`ORDER_SHIPPING_ADDRESS_LABELS`).
 */

export const ADDRESS_CHANGE_LABELS = {
  signedDescription:
    "Hợp đồng đã ký: địa chỉ giao đổi ngay khi ghi nhận bằng chứng khách đồng ý, và được ghi vào phụ lục hợp đồng.",
  contractLoading: "Đang kiểm tra hợp đồng của đơn…",
  contractFailed: "Không tải được hợp đồng của đơn nên chưa biết cần bằng chứng hay không.",
  retry: "Thử lại",
  note: {
    label: "Ghi chú",
    placeholder: "Ví dụ: khách đổi kho nhận, đã thống nhất qua chat ngày…",
    required: "Ghi chú là bắt buộc khi hợp đồng đã ký",
    tooLong: "Ghi chú tối đa 1000 ký tự",
  },
  evidence: {
    label: "Bằng chứng khách đồng ý",
    kindFile: "Tệp đính kèm (email, văn bản xác nhận)",
    kindMessage: "Tin nhắn của khách",
    fileRequired: "Chọn tệp bằng chứng và chờ tải lên xong",
    messageRequired: "Chọn tin nhắn của khách làm bằng chứng",
    messageLabel: "Tin nhắn khách đã đồng ý",
    messageHint:
      "Chỉ hiện tin do chính khách gửi trong chat về đơn này hoặc chưa gắn đơn mà bạn được xem, mới nhất trước.",
    /** Upload slot refusals that differ from the window evidence wording. */
    orderGone: "Đơn không còn đổi được địa chỉ giao (đã dán nhãn hoặc đã đổi bước). Tải lại trang.",
  },

  /** §B1.2 error codes (vi text of the bundle). */
  errors: {
    ORDER_ADDRESS_CHANGE_EVIDENCE_REQUIRED:
      "Hợp đồng đã ký: đổi địa chỉ giao cần bằng chứng khách đồng ý — đính kèm đúng một tệp hoặc một tin nhắn của khách.",
  },
  done: {
    title: "Đã đổi địa chỉ giao theo bằng chứng khách đồng ý.",
    appendix: "Phụ lục hợp đồng ghi lần đổi này:",
    /** HOP-DONG-API-L6 §E: phụ phí do Kế toán nhập sau. */
    surchargePending: "Phụ phí: chờ Kế toán nhập",
    dismiss: "Đóng",
  },
} as const;
