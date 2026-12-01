/**
 * Chữ của các khối trợ lý gắn vào màn có sẵn (kế hoạch v2 FE-1, FE-4a, FE-4b, FE-5): việc cần xử lý trên dashboard, tóm
 * tắt đầu ca trên sơ đồ kho, "Vì sao đơn chưa chạy?", soát giá, gợi ý khớp giao dịch, chỗ tìm thùng, nháp / tóm tắt chat.
 * File riêng (không sửa `labels-assistant.ts`) để các PR trợ lý song song không sửa chung một file.
 */

export const ASSISTANT_WORK_QUEUE_LABELS = {
  title: "Việc cần xử lý (trợ lý)",
  shiftTitle: (prefix: string) => `Tóm tắt đầu ca — kho ${prefix}`,
  description: "Trợ lý gom từ các màn bạn có quyền xem. Bấm từng dòng để kiểm tại màn gốc.",
  empty: "Không có việc nào",
  loading: "Đang tải việc cần xử lý",
  loadError: "Không tải được việc cần xử lý.",
  retry: "Thử lại",
} as const;

export const ASSISTANT_NEXT_STEPS_LABELS = {
  title: "Vì sao đơn chưa chạy?",
  description: "Gợi ý của trợ lý, đọc từ trạng thái đơn, hợp đồng, đợt giao và đợt thanh toán.",
  moving: "Đơn đang chạy bình thường",
  nextStep: "Việc tiếp theo",
  batch: (seq: number) => `Đợt giao ${seq}`,
  amountDue: "Cần thu",
  truncated: "Còn vướng mắc khác",
  notLive: (statusLabel: string) => `Đơn không còn chạy: ${statusLabel}`,
  status: (statusLabel: string) => `Trạng thái: ${statusLabel}`,
  loading: "Đang kiểm đơn",
  retry: "Thử lại",
} as const;

export const ASSISTANT_PRICE_REVIEW_LABELS = {
  title: "Soát giá (trợ lý)",
  hint: "Gợi ý của trợ lý: so giá báo với giá riêng, giá chuẩn và giá bán gần nhất. Không thay phần kiểm giá ở trên.",
  caption: "Soát giá theo dòng",
  loading: "Đang soát giá",
  retry: "Thử lại",
  empty: "Báo giá chưa có dòng nào",
  flags: "Cờ của báo giá",
  columns: {
    line: "Dòng",
    sku: "SKU",
    quoted: "Giá báo",
    customer: "Giá riêng khách",
    standard: "Giá chuẩn",
    lastSold: "Giá bán gần nhất",
    delta: "Chênh lệch",
    flags: "Cờ",
  },
  lastSoldMeta: (date: string, orderNumber: string | null) =>
    orderNumber ? `${date} · ${orderNumber}` : date,
  delta: (percent: string) => `${percent}%`,
  credit: {
    title: "Tín dụng của khách",
    limit: "Hạn mức",
    noLimit: "Không đặt hạn mức",
    outstanding: "Dư nợ",
    overdue: "Quá hạn",
    available: "Còn dùng được",
    oldestOverdue: "Hạn quá hạn cũ nhất",
  },
} as const;

export const ASSISTANT_MATCH_LABELS = {
  title: "Gợi ý khớp (trợ lý)",
  description:
    "Trợ lý chấm điểm các đợt còn phải thu theo nội dung và số tiền chuyển khoản. Kiểm lại trước khi gán.",
  ambiguous: "Có nhiều đợt giống nhau, kiểm kỹ trước khi gán",
  empty: "Trợ lý chưa thấy đợt nào khớp",
  score: (score: number) => `${score}/100`,
  scoreLabel: "Điểm",
  due: (date: string) => `hạn ${date}`,
  pick: "Chọn",
  pickLabel: (contract: string, label: string) => `Chọn ${contract} ${label} để gán`,
  loading: "Đang tìm đợt khớp",
  retry: "Thử lại",
} as const;

export const ASSISTANT_CARTON_LABELS = {
  title: "Nên tìm ở đâu (trợ lý)",
  description: "Thứ tự gợi ý theo sổ kho, nhiệm vụ cất hàng và sơ đồ kho.",
  empty: "Trợ lý chưa có gợi ý vị trí cho thùng này",
  loading: "Đang tìm chỗ nên tìm",
  retry: "Thử lại",
} as const;

export const ASSISTANT_CHAT_LABELS = {
  group: "Trợ lý soạn tin",
  reply: "Soạn trả lời",
  summary: "Tóm tắt",
  replyTitle: "Soạn trả lời cho khách",
  replyDescription: "Trợ lý đọc 20 tin gần nhất khách đã thấy (không đọc ghi chú nội bộ).",
  summaryTitle: "Tóm tắt hội thoại",
  summaryDescription: "Dành cho nhân viên: tóm tắt có đọc cả ghi chú nội bộ, không gửi cho khách.",
  instruction: "Hướng dẫn cho trợ lý (không bắt buộc)",
  instructionPlaceholder: "Ví dụ: nhắc khách hợp đồng chưa ký",
  instructionCount: (length: number, max: number) => `${length}/${max}`,
  insert: "Đưa vào ô nhập",
  customerAsks: "Khách hỏi gì",
  promisesMade: "Đã hứa gì",
  openQuestions: "Còn bỏ ngỏ",
  noItems: "Không có",
} as const;
