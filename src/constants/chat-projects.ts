import { ADMIN_ROUTES } from "./routes";

export const CHAT_PROJECT_API = {
  dossier: (projectId: string) => `/chat/projects/${encodeURIComponent(projectId)}/dossier`,
  move: (id: string, messageId: string) =>
    `/chat/conversations/${encodeURIComponent(id)}/messages/${encodeURIComponent(messageId)}/move`,
  conversations: "/chat/conversations",
} as const;
export const CHAT_PROJECT_LABELS = {
  openProject: "Mở chat dự án",
  general: "Trao đổi chung",
  unknown: "Dự án thiết kế",
  dossier: "Hồ sơ dự án",
  requestCard: {
    design: "Thiết kế",
    create: "Lập báo giá",
    cartons: (count: number | null) => `${count ?? ""} thùng`,
    delivery: (date: string) => ` · giao mong muốn ${date}`,
    approved: (approved: number, total: number) => `Đã duyệt ${approved}/${total}`,
    returned: (reason: string) => `Lý do trả lại: ${reason}`,
    closed: (reason: string) => `Lý do đóng: ${reason}`,
    quote: (number: string | null) => `Báo giá ${number ?? ""}`,
  },
  request: "Yêu cầu báo giá",
  requestStates: { OPEN: "Đang mở", CLOSED: "Đã đóng" },
  requests: "Yêu cầu báo giá",
  quotes: "Báo giá",
  orders: "Đơn hàng và hợp đồng",
  failed: "Không tải được dự án.",
  empty: "Chưa có chứng từ trong dự án.",
  retry: "Thử lại",
  loading: "Đang tải dự án…",
  move: "Chuyển sang dự án",
  project: "Dự án",
  moved: "Đã sao chép tin nhắn sang dự án.",
  replayed: "Tin nhắn đã được chuyển trước đó.",
  openTarget: "Mở hội thoại đích",
  card: {
    openQuote: "Mở báo giá",
    openContract: "Mở hợp đồng",
    openOrder: (number: string) => `Mở đơn ${number}`,
    converted: (number: string) => `Đã lên đơn ${number}`,
    validUntil: (date: string) => `hiệu lực đến ${date}`,
  },
  quick: "Lập báo giá nhanh",
  /** Visible text of the thread-header button; its accessible name stays `quick` (cards also say "Lập báo giá"). */
  quickShort: "Lập báo giá",
  /** Dialog description — kept to a few words. */
  quickHint: "Nhập số thùng",
  cartons: "Số thùng",
  noPreview: "Chưa có ảnh xem trước",
  noDesigns: "Dự án chưa có thiết kế đã duyệt kèm SKU.",
  pickFirst: "Chọn một dự án của khách để thấy các thiết kế đã duyệt.",
  noProjects:
    "Khách chưa có dự án thiết kế nào, nên chưa lập báo giá được. Nhờ khách tạo dự án và gửi thiết kế trên cửa hàng; khi thiết kế được duyệt, quay lại đây để lập báo giá.",
  continue: "Mở form báo giá",
  cancel: "Huỷ",
  pick: "Chọn dự án",
  supplement: (number: string) => `Bổ sung của ${number}`,
  /** A request answered by a quote (outcome QUOTED): the quote it was drawn into. */
  quotedAs: "Báo giá đã lập",
  /** A sent quote Sales took back to revise (`revisionCause` SALES_WITHDRAWN), with the reason the customer reads. */
  salesWithdrawn: "Sale thu hồi để sửa",
  customerChanges: "Khách yêu cầu sửa",
  withdrawnNote: (note: string) => `Lý do: ${note}`,
  amended: (number: string) => `Đã sửa theo ${number}`,
  unknownStatus: "Chưa rõ trạng thái",
  outcomes: {
    MERGED: "Đã gộp vào báo giá",
    CLOSED_BY_STAFF: "Nhân viên đã đóng yêu cầu",
    CLOSED: "Đã đóng",
    QUOTED: "Đã lập báo giá",
  },
  merges: {
    PENDING: "Đang chờ gộp",
    ABSORBED: "Đã gộp",
    DECLINED: "Đã từ chối gộp",
    WITHDRAWN: "Đã rút yêu cầu gộp",
  },
  errors: {
    CHAT_NOT_ASSIGNEE: "Chỉ nhân viên đang phụ trách được chuyển tin nhắn.",
    CHAT_MESSAGE_NOT_FOUND: "Không tìm thấy tin nhắn.",
    CHAT_CONVERSATION_ENDED: "Hội thoại đã kết thúc, không thể chuyển tin nhắn.",
  },
} as const;
export const QUICK_QUOTE_PARAM = "quickQuote";
export const QUICK_QUOTE_MAX_CARTONS = 2147483647;
export const quickQuoteHref = (prefill: string) =>
  `${ADMIN_ROUTES.quotes.create}?${QUICK_QUOTE_PARAM}=${encodeURIComponent(prefill)}`;
export const CHAT_DOSSIER_QUERY_ROOT = ["chat", "project-dossier"] as const;
