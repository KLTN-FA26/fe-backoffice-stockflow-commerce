/**
 * Kế hoạch 2 (04/12): soạn hợp đồng dễ dùng hơn — ô "Còn thiếu để gửi" (BE `GET …/contract/send-readiness`), bốn phần
 * soạn theo thứ tự làm, nhắc do FE tự tính (không khoá nút), "giao chậm nhất ngày X", ngày giao khách gợi ý.
 */

/** "09/12/2026, 23/12/2026" — ngày đã định dạng sẵn. */
const dayList = (days: readonly string[]) => days.join(", ");

export const DELIVERY_DEADLINE_LABELS = {
  /** Hai ngày trùng nhau (cách làm A): "Chậm nhất 09/12/2026". */
  latest: (day: string) => `Chậm nhất ${day}`,
} as const;

export const CONTRACT_DRAFTING_LABELS = {
  readiness: {
    title: "Còn thiếu để gửi",
    count: (n: number) => `${n} mục`,
    ready: "Đủ điều kiện gửi",
    /** Hợp đồng vừa lập: BE điền mặc định cho cả bốn phần, Sale kiểm lại. */
    prefilled: "Các ô đã điền sẵn, kiểm lại trước khi gửi.",
    /** Form soạn còn thay đổi chưa lưu: câu trả lời của BE là về bản đã lưu, không phải về các ô đang sửa. */
    unsaved: "Chưa lưu",
    loading: "Đang kiểm…",
    /** API lỗi: nút Gửi vẫn bấm được, BE kiểm lần cuối lúc gửi. */
    error: "Chưa kiểm được",
    goTo: "Tới ô cần sửa",
    sendBlocked: (n: number) => `còn ${n} mục`,
    sendBlockedTitle: (n: number) => `Còn ${n} mục chưa xong.`,
    /** Một lý do của BE theo `code` (+ `params`) — nhãn ngắn; mã lạ thì hiện câu của BE. */
    reasons: {
      NOT_YOUR_CUSTOMER: "Khách của Sale khác",
      SUPPLEMENT_OPEN: (quote: string | null) =>
        quote ? `Báo giá bổ sung ${quote} đang mở` : "Báo giá bổ sung đang mở",
      MERGE_ASK_PENDING: "Khách đang xin gộp hàng",
      NOT_DRAFT: "Hợp đồng không còn nháp",
      CREDIT_REVIEW_PENDING: "Chờ kế toán duyệt",
      TERMS_REVIEW_PENDING: "Chờ duyệt điều khoản",
      TERMS_REVIEW_REQUIRED: "Cần duyệt điều khoản",
      ORDER_NOT_DRAFT: "Đơn không còn nháp",
      UNSCHEDULED_LINES: "Lịch giao lệch số thùng",
      PLAN_TOTAL_MISMATCH: "Thanh toán lệch tổng đơn",
      CONTENT_STALE: "Lệch nội dung đơn",
      WINDOW_MISSING: (batch: number | null) =>
        batch ? `Đợt ${batch}: chưa có hạn giao` : "Chưa có hạn giao",
      WINDOW_PAST: (batch: number | null) =>
        batch ? `Đợt ${batch}: hạn giao đã qua` : "Hạn giao đã qua",
      CUSTOMER_NOT_ACTIVE: "Khách ngừng hoạt động",
      CREDIT_NOT_APPROVED: "Chưa có hạn mức nợ",
    },
  },
  sections: {
    schedule: "Lịch giao",
    payment: "Lịch thanh toán",
    terms: "Điều khoản",
    signers: "Người ký",
  },
  deadline: {
    /** One name with the contract as read, the delivery tab and "Dời hạn giao". */
    label: "Hạn giao",
    batch: (seq: number) => `Hạn giao đợt ${seq}`,
    /** Dữ liệu cũ có khoảng ngày thật: giữ nguyên cho tới khi Sale chọn một ngày. */
    legacyRange: (range: string) => `Đang là ${range}`,
    customerSuggested: (days: readonly string[]) => `Khách muốn: ${dayList(days)}`,
    /** Under a date the form filled in by itself from the customer's wish, until Sales pick another or save. */
    asSuggested: "Theo khách muốn",
    laterThanPrevious: "Hạn đợt sau không sớm hơn đợt trước",
  },
  save: "Lưu hợp đồng",
  preview: "Xem bản hợp đồng",
  /** Bản PAdES đã ký số (`signed-file?copy=original`), cạnh nút tải bản có ô "ĐÃ KÝ". */
  signedOriginal: "Tải bản gốc ký số",
} as const;

/** Kế hoạch 2 §C: ngày khách muốn giao khi xin báo giá — chỉ để gợi ý cho Sale, không ràng buộc. */
export const DESIRED_DELIVERY_LABELS = {
  summary: (count: number, days: readonly string[]) =>
    `Khách muốn giao ${count} đợt: ${dayList(days)}`,
  setBatches: (count: number) => `Đặt ${count} đợt giao theo khách`,
} as const;
