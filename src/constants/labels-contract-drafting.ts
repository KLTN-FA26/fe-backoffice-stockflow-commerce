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
    payment: "Thanh toán",
    terms: "Điều khoản",
    signers: "Người ký",
  },
  /** Giá trị điền sẵn khi lập (BE mặc định / ngày khách gợi ý): Sale phải kiểm lại. */
  suggested: "Gợi ý",
  /** Nhắc do FE tự tính — chỉ để nhắc, không khoá nút. */
  hints: {
    title: "Nhắc",
    planShort: (percent: string, missing: string) =>
      `Lịch thanh toán mới đủ ${percent}, còn thiếu ${missing}.`,
    planOver: (percent: string, over: string) =>
      `Lịch thanh toán vượt tổng đơn: ${percent}, dư ${over}.`,
    cartons: (sku: string, scheduled: number, ordered: number) =>
      `${sku}: các đợt có ${scheduled} / ${ordered} thùng của đơn.`,
  },
  deadline: {
    label: "Giao chậm nhất",
    batch: (seq: number) => `Đợt ${seq} giao chậm nhất`,
    /** Dữ liệu cũ có khoảng ngày thật: giữ nguyên cho tới khi Sale chọn một ngày. */
    legacyRange: (range: string) => `Đang là ${range}`,
    customerSuggested: (days: readonly string[]) => `Khách muốn: ${dayList(days)}`,
    laterThanPrevious: "Hạn đợt sau không sớm hơn đợt trước",
  },
  preview: "Xem bản hợp đồng",
  /** Bản PAdES đã ký số (`signed-file?copy=original`), cạnh nút tải bản có ô "ĐÃ KÝ". */
  signedOriginal: "Tải bản gốc ký số",
  /** Dải tóm tắt đầu form soạn: số liệu chính, chỉ đọc. */
  summary: {
    region: "Tóm tắt hợp đồng",
    customer: "Khách hàng",
    total: "Tổng đơn (có thuế)",
    batches: (count: number) => `${count} đợt giao`,
    deadline: "Hạn giao cuối",
  },
} as const;

/** Kế hoạch 2 §C: ngày khách muốn giao khi xin báo giá — chỉ để gợi ý cho Sale, không ràng buộc. */
export const DESIRED_DELIVERY_LABELS = {
  summary: (count: number, days: readonly string[]) =>
    `Khách muốn giao ${count} đợt: ${dayList(days)}`,
  setBatches: (count: number) => `Đặt ${count} đợt giao theo khách`,
} as const;
