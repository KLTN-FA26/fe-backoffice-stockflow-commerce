/**
 * Chữ của hai trang quản trị trợ lý (FE-7, contract §5): "Câu trả lời bị chấm" (`GET /assistant/feedback`) và "Thống kê
 * trợ lý" (`GET /assistant/usage`). File riêng để các phần song song không sửa chung `labels-assistant.ts`.
 */

import type { ANSWER_VERDICTS } from "./assistant";

export const ASSISTANT_ADMIN_NAV_LABELS = {
  markedAnswers: "Câu trả lời bị chấm",
  usage: "Thống kê trợ lý",
} as const;

export const ANSWER_VERDICT_LABELS: Record<(typeof ANSWER_VERDICTS)[number], string> = {
  DOWN: "Bị chấm sai",
  UP: "Được chấm đúng",
};

export const MARKED_ANSWERS_LABELS = {
  pageTitle: "Câu trả lời bị chấm",
  noun: "câu trả lời",
  verdict: "Đánh giá",
  dateFilter: "thời điểm chấm",
  dateChip: "Ngày chấm",
  columns: {
    question: "Câu hỏi",
    answer: "Câu trả lời",
    tools: "Công cụ đã gọi",
    comment: "Góp ý",
    rater: "Người chấm",
    givenAt: "Thời điểm",
  },
  noQuestion: "Không có câu hỏi",
  noComment: "Không có góp ý",
  noTools: "Không gọi công cụ",
  unknownRater: "Chưa ghi vai trò",
  allWarehouses: "Không gắn kho",
  rowActions: (question: string) => `Thao tác với câu trả lời: ${question}`,
  copyGoldenCase: "Sao chép thành ca kiểm thử",
  emptyTitle: "Chưa có câu trả lời nào bị chấm",
  emptyDescription: "Trong khoảng ngày này chưa ai chấm câu trả lời của trợ lý.",
  forbiddenDescription: "Tài khoản của bạn chưa được cấp quyền xem đánh giá câu trả lời.",
  noReadDescription: "Bạn cần quyền xem đánh giá câu trả lời của trợ lý.",
  notFoundTitle: "Không tìm thấy trang",
  notFoundDescription: "Trang quản trị trợ lý này không tồn tại hoặc đã tắt.",
} as const;

/** Khoá tính năng của BE (contract §5.2). Khoá lạ → hiện nguyên khoá. */
export const ASSISTANT_FEATURE_LABELS: Readonly<Record<string, string>> = {
  chat: "Hỏi trợ lý",
  today: "Thẻ hôm nay",
  "next-steps": "Vì sao đơn chưa chạy",
  "reply-draft": "Nháp trả lời khách",
  "chat-summary": "Tóm tắt hội thoại",
  "price-review": "Soát giá báo giá",
  "match-suggestions": "Gợi ý khớp giao dịch",
  collections: "Cần thu",
  "reminder-draft": "Nháp nhắc nợ",
  "work-queue": "Việc cần xử lý",
  "carton-investigation": "Tìm thùng",
  "production-follow-ups": "Cần đôn đốc",
  "producer-message-draft": "Nháp tin nhà sản xuất",
  "error-explanation": "Giải thích lỗi",
};

export const USAGE_LABELS = {
  pageTitle: "Thống kê trợ lý",
  from: "Từ ngày",
  to: "Đến ngày",
  rangeHint: "Tối đa 92 ngày, tính theo giờ Việt Nam",
  rangeMissing: "Chọn đủ ngày bắt đầu và ngày kết thúc",
  feature: "Tính năng",
  role: "Vai trò",
  otherRole: "Vai trò khác",
  roleJoin: " + ",
  searchFeature: "Tìm tính năng…",
  searchRole: "Tìm vai trò…",
  emptyOption: "Không có lựa chọn",
  chartTitle: "Lượt dùng theo ngày",
  chartDescription: (total: string) => `Tổng ${total} lượt trong khoảng đã chọn`,
  chartLoading: "Đang tải biểu đồ…",
  pageLoading: "Đang tải thống kê trợ lý…",
  uses: "Lượt dùng",
  columns: { day: "Ngày", feature: "Tính năng", role: "Vai trò", uses: "Lượt dùng" },
  tableCaption: "Số lượt dùng theo ngày, tính năng và vai trò",
  emptyTitle: "Chưa có lượt dùng nào",
  emptyDescription: "Trong khoảng ngày này chưa ai dùng trợ lý.",
  noMatchTitle: "Không tìm thấy kết quả",
  noMatchDescription: "Không có lượt dùng nào khớp tính năng hoặc vai trò đang chọn.",
  clearFilters: "Bỏ bộ lọc",
  forbiddenDescription: "Tài khoản của bạn chưa được cấp quyền xem thống kê trợ lý.",
  noReadDescription: "Bạn cần quyền xem thống kê sử dụng trợ lý.",
} as const;
