/** Hộp xác nhận của các thao tác hoá đơn điện tử ra ngoài hệ thống / phá huỷ (docs 21 §4.2). */

export type Confirmable =
  "issue" | "void" | "voidUnsendable" | "resubmit" | "reopen" | "withdraw" | "reduceFailedDelivery";

export const CONFIRM: Record<
  Confirmable,
  { title: string; description: string; danger?: boolean; reasonLabel?: string }
> = {
  issue: {
    title: "Phát hành hoá đơn?",
    description:
      "Hoá đơn được ký số, cấp số và nộp cơ quan thuế, mang ngày hôm nay. Phát hành rồi chỉ điều chỉnh hoặc thay thế được.",
  },
  void: {
    title: "Huỷ hoá đơn nháp?",
    description: "Nháp chưa từng gửi nhà cung cấp sẽ bị huỷ và không dùng lại được.",
    danger: true,
    reasonLabel: "Lý do huỷ",
  },
  // WF-05 Q-8 (F-14): bản giảm do giao thất bại không gửi được qua NCC (NCC cũ / không dùng được / từ chối nhiều lần)
  voidUnsendable: {
    title: "Huỷ bản giảm không gửi được?",
    description:
      "Huỷ xong, Kế toán lập hoá đơn giảm trên cổng nhà cung cấp rồi ghi vào hoá đơn gốc. Bản giảm này không dùng lại được.",
    danger: true,
    reasonLabel: "Vì sao không gửi được",
  },
  resubmit: {
    title: "Gửi lại như giao dịch mới?",
    description:
      "Chỉ làm khi nhà cung cấp đã xác nhận KHÔNG giữ hoá đơn này — gửi nhầm có thể thành hai hoá đơn.",
    danger: true,
  },
  reopen: {
    title: "Mở lại thành nháp?",
    description: "Hoá đơn bị từ chối trở lại nháp để sửa nguyên nhân rồi phát hành lại.",
  },
  // BE HĐ-1 (`EInvoiceIssuance.withdraw`), WF-05 Q-5
  withdraw: {
    title: "Rút hoá đơn khỏi nhà cung cấp?",
    description:
      "Hệ thống hỏi lại nhà cung cấp, họ còn giữ hoá đơn thì không rút được. Rút xong, hoá đơn thành “Bị từ chối” để mở lại.",
    danger: true,
    reasonLabel: "Đã kiểm tra gì với nhà cung cấp",
  },
  // WF-05 BE-11 (F-15)
  reduceFailedDelivery: {
    title: "Lập bản giảm do giao thất bại?",
    description:
      "Hệ thống lập nháp giảm phần còn lại của hoá đơn vì giao không thành công. Kế toán phát hành nháp đó như thường.",
  },
};

/** Ô lý do của hộp "Phát hành" khi nháp thành lập trễ (WF-05 Q-10). */
export const LATE_REASON_LABEL = "Lý do phát hành trễ (ghi vào nhật ký)";
/** Ô văn bản của bộ phận hỗ trợ NCC khi rút (WF-05 Q-5, F-12). */
export const SUPPORT_REFERENCE_LABEL = "Số phiếu / nội dung trả lời của hỗ trợ nhà cung cấp";
