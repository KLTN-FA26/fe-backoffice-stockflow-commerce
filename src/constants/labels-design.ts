/**
 * Thiết kế của khách (module 12) ở back-office — mã BE và nhãn tiếng Việt dùng chung giữa các feature (duyệt thiết kế,
 * vòng duyệt, yêu cầu báo giá, chat) mà không import chéo. Nguồn: BE origin/develop 5fe7b9a16 — `DesignStatus`,
 * `DesignDecisionType`, `api/DesignArtifactRole`, `service/DesignPreflight.java:126-162`, `QuoteRequestStatus`.
 */

/**
 * BE `DesignStatus` (nhánh feat/design-print-methods): khách gửi lượt → `SALES_REVIEW` (Nhân viên Sale xem trước) →
 * Sale chuyển → `PENDING_REVIEW` (Điều phối sản xuất duyệt kỹ thuật) → `APPROVED`.
 */
export const DESIGN_STATUSES = [
  "DRAFT",
  "SALES_REVIEW",
  "PENDING_REVIEW",
  "APPROVED",
  "ARCHIVED",
] as const;
export type DesignStatus = (typeof DESIGN_STATUSES)[number];

/** Cùng giá trị với `features/chat/selectors.ts` (chat sẽ chuyển sang dùng bản này). */
export const DESIGN_STATUS_LABELS: Readonly<Record<string, string>> = {
  DRAFT: "Bị trả lại / nháp",
  SALES_REVIEW: "Chờ Sale xem",
  PENDING_REVIEW: "Chờ duyệt kỹ thuật",
  APPROVED: "Đã duyệt",
  ARCHIVED: "Đã lưu trữ",
};

/** Khoá `lib/status-map` để `StatusDot` tô đúng tone cho trạng thái thiết kế. */
export const DESIGN_STATUS_TONE_KEY: Readonly<Record<DesignStatus, string>> = {
  DRAFT: "DRAFT",
  SALES_REVIEW: "PENDING_APPROVAL",
  PENDING_REVIEW: "PENDING_APPROVAL",
  APPROVED: "APPROVED",
  ARCHIVED: "CLOSED",
};

/**
 * BE `DesignDecisionType`. Lịch sử cũ có thể mang mã khác (vd `SENT_TO_CUSTOMER`) → schema để chuỗi, màn hình tra bảng
 * này và hiện nguyên mã khi không có nhãn.
 */
export const DESIGN_DECISION_LABELS: Readonly<Record<string, string>> = {
  CREATED: "Tạo thiết kế",
  DERIVED_FROM_SNAPSHOT: "Tạo từ bản đã duyệt",
  PREFLIGHT_FAILED: "Kiểm tra file không đạt",
  SUBMITTED_FOR_REVIEW: "Gửi duyệt",
  RETURNED: "Trả lại",
  APPROVED: "Duyệt",
  ARCHIVED: "Lưu trữ",
  QUOTE_REQUESTED: "Yêu cầu báo giá",
  ADDED_TO_PROJECT: "Thêm vào dự án",
  REMOVED_FROM_PROJECT: "Bỏ khỏi dự án",
  SALES_FORWARDED: "Sale chuyển duyệt kỹ thuật",
  SALES_RETURNED: "Sale trả lại",
  WITHDRAWN: "Khách rút lại",
};

/**
 * Vị trí của một bản trong lượt duyệt — BE `DesignReviewRoundResponse.Design.roundState`. Màn lượt hiện giá trị này,
 * không hiện `design.status` (bản có thể đã sang lượt sau).
 */
export const DESIGN_ROUND_STATES = [
  "SALES_REVIEW",
  "PENDING_REVIEW",
  "APPROVED",
  "RETURNED",
  "WITHDRAWN",
] as const;
export type DesignRoundState = (typeof DESIGN_ROUND_STATES)[number];

/** Kết quả cuối của một bản trong lượt (`designs[].outcome`); vắng khi còn chờ. */
export const DESIGN_ROUND_OUTCOMES = ["APPROVED", "RETURNED", "WITHDRAWN"] as const;
export type DesignRoundOutcome = (typeof DESIGN_ROUND_OUTCOMES)[number];

/** Kết quả bước Sale (`designs[].salesOutcome`); vắng khi còn chờ Sale và luôn vắng với bản khách đã rút. */
export const DESIGN_SALES_OUTCOMES = ["FORWARDED", "RETURNED"] as const;

/** Ai trả lại bản nháp (`DesignDraftResponse.lastReturn.decision`). */
export const DESIGN_RETURN_DECISIONS = ["SALES_RETURNED", "RETURNED"] as const;

/** BE `DesignArtifactRole`. Khách gửi ba loại đầu; hướng dẫn sản xuất do hệ thống sinh khi duyệt.
 * Tên hiển thị theo docs 12 §3 (vai trò của file trong bộ file xuất, chốt lại 2026-12-01): `PRINT_READY` là
 * "file mô tả thiết kế", `TECHNICAL_SPEC` là "file đặc tả thiết kế" — hai file khác nhau, không gộp tên. */
export const DESIGN_ARTIFACT_ROLES = [
  "CUSTOMER_PREVIEW",
  "PRINT_READY",
  "TECHNICAL_SPEC",
  "PRODUCTION_INSTRUCTION",
] as const;
export type DesignArtifactRole = (typeof DESIGN_ARTIFACT_ROLES)[number];

/** Bộ file khách gửi duyệt, theo thứ tự hiển thị. */
export const DESIGN_SUBMISSION_ROLES = [
  "CUSTOMER_PREVIEW",
  "PRINT_READY",
  "TECHNICAL_SPEC",
] as const satisfies readonly DesignArtifactRole[];

/** File hệ thống sinh khi Điều phối duyệt (BE `DesignReviewService` → `ProductionInstructionSheet`), không do khách gửi. */
export const DESIGN_GENERATED_ROLES = [
  "PRODUCTION_INSTRUCTION",
] as const satisfies readonly DesignArtifactRole[];

export const DESIGN_ARTIFACT_ROLE_LABELS: Readonly<Record<string, string>> = {
  CUSTOMER_PREVIEW: "Ảnh xem trước",
  PRINT_READY: "File mô tả thiết kế",
  TECHNICAL_SPEC: "File đặc tả thiết kế",
  PRODUCTION_INSTRUCTION: "Hướng dẫn sản xuất",
};

/** Mã lỗi preflight của BE (`DesignPreflight.java:126-162`). */
export const PREFLIGHT_CODE_LABELS: Readonly<Record<string, string>> = {
  FONT_NOT_EMBEDDED: "Font chưa nhúng",
  LOW_RESOLUTION: "Ảnh dưới độ phân giải tối thiểu",
  RGB_COLOUR: "Ảnh RGB sẽ đổi sang CMYK",
  NO_BLEED: "Trang không có tràn lề",
  PDF_UNREADABLE: "Không mở được file",
  IMAGE_UNREADABLE: "Không mở được file",
  RASTER_ARTWORK: "Ảnh bitmap",
};

/** BE `QuoteRequestStatus`. */
export const DESIGN_QUOTE_REQUEST_STATUS_LABELS: Readonly<Record<string, string>> = {
  OPEN: "Đang mở",
  CLOSED: "Đã đóng",
};

/** Chữ trên màn duyệt thiết kế. */
export const DESIGN_REVIEW_LABELS = {
  notFoundTitle: "Thiết kế không còn chờ duyệt",
  notFoundDescription: "Thiết kế đã bị trả lại cho khách hoặc khách đã xoá.",
  backToRounds: "Về danh sách vòng duyệt",
  backToRound: "Về vòng duyệt",
  colorDisclaimer: "Màu in thật có thể khác màn hình.",
  approve: "Duyệt",
  return: "Trả lại",
  approveTitle: "Duyệt thiết kế?",
  approveDescription:
    "Duyệt sẽ đóng dấu file mô tả thiết kế, cấp SKU riêng bạn nhập cho khách và khoá thiết kế.",
  /** Ô SKU riêng khi duyệt (kltn-docs 12 §4.5, chốt lại 2026-12-05: Điều phối nhập, không tự sinh). */
  customerSkuLabel: "SKU riêng của khách",
  customerSkuHint: (prefix: string) =>
    `Bắt đầu bằng ${prefix} rồi thêm phần đuôi. Mã đã cấp không đổi được.`,
  customerSkuRequired: "Nhập SKU riêng của khách để duyệt",
  customerSkuMalformed: "SKU chỉ gồm chữ, số, dấu - _ ., bắt đầu bằng chữ hoặc số, tối đa 64 ký tự",
  customerSkuPrefix: (prefix: string) =>
    `SKU riêng phải bắt đầu bằng ${prefix} và có thêm phần đuôi`,
  customerSkuBatchHint:
    "Mỗi SKU riêng bắt đầu bằng SKU quy cách của thiết kế rồi thêm phần đuôi. Mã đã cấp không đổi được.",
  customerSkuDuplicate: "Trùng SKU với một thiết kế khác trong lần duyệt này",
  customerSkuChecking: "Đang kiểm tra SKU…",
  customerSkuNoSource: "Thiết kế chưa có quy cách gốc — không cấp được SKU riêng",
  // BE (`CustomerSkuService.issue`) trả câu tiếng Anh cho hai lỗi này — FE tự nói bằng tiếng Việt.
  customerSkuSourceUnavailable:
    "Sản phẩm hoặc quy cách gốc đang ngừng xuất bản nên chưa cấp được SKU riêng. Xuất bản lại rồi duyệt.",
  productNotCustomizable:
    "Sản phẩm gốc không phải loại thiết kế được nên không cấp được SKU riêng.",
  approveNotesLabel: "Ghi chú (tuỳ chọn)",
  returnTitle: "Trả lại thiết kế cho khách",
  returnDescription: "Khách sẽ thấy lý do này và gửi lại bộ file sau khi sửa.",
  returnReasonLabel: "Lý do trả lại (khách sẽ thấy)",
  deciding: "Đang duyệt — có thể mất tới một phút",
  approved: "Đã duyệt — đã sinh SKU riêng",
  approvedWithSku: "Đã duyệt — SKU riêng",
  returned: "Đã trả lại thiết kế cho khách",
  slowOutcome: "Đang xử lý lâu — đã tải lại danh sách",
  staleReload: "Đã tải lại thiết kế — xem lại bộ file rồi quyết định lại.",
  inProject: "Thuộc một dự án — duyệt trong vòng duyệt",
  preflightBlocked: "File mô tả thiết kế có lỗi chặn — nên trả lại",
  /** BO-UX-8: kết quả kiểm tra file mô tả thiết kế ngay trong hộp "Duyệt". */
  preflightRunning: "Đang kiểm tra file mô tả thiết kế…",
  preflightPassed: "Kiểm tra file mô tả thiết kế: đạt, không có lỗi chặn.",
  preflightNoFile: "Chưa có file mô tả thiết kế để kiểm tra.",
  preflightFailed:
    "Không chạy được kiểm tra file mô tả thiết kế — vẫn duyệt được, nên xem lại file trước.",
  preflightBlockingTitle: "Kiểm tra file mô tả thiết kế có lỗi chặn:",
  preflightAcknowledge: "Tôi đã xem lỗi chặn và vẫn duyệt",
  /** BO-UX-9: sau khi quyết định, mở thiết kế kế tiếp của hàng đợi. */
} as const;

/** Chữ trên màn vòng duyệt dự án (BO-4). */
export const DESIGN_ROUND_LABELS = {
  listTitle: "Vòng duyệt dự án",
  /** Kết quả "Duyệt tất cả" cho thiết kế BE không gửi tên (thay cho mảnh UUID). */
  unnamedDesign: "Thiết kế chưa đặt tên",
  emptyTitle: "Chưa có bản Sale chuyển",
  emptyDescription:
    "Bản khách gửi qua Sale xem trước; Sale chuyển duyệt thì vòng hiện ở đây, vòng mới thay đổi trước.",
  notFoundTitle: "Không tìm thấy vòng duyệt",
  notFoundDescription: "Vòng duyệt không tồn tại hoặc đường dẫn không hợp lệ.",
  statusOpen: "Đang chờ",
  statusClosed: "Đã đóng",
  /** Vòng đã đóng ở cột "Chờ bao lâu" và ở bộ lọc "Trạng thái": mọi thiết kế trong vòng đã có quyết định. */
  statusDecided: "Đã quyết",
  statusFilter: "Trạng thái",
  statusAll: "Tất cả",
  outcomeApproved: "Đã duyệt",
  outcomeReturned: "Đã trả lại",
  outcomeWithdrawn: "Khách đã rút",
  outcomeAtSales: "Chờ Sale xem",
  outcomeWaiting: "Đang chờ",
  outcomeGone: "Không còn dữ liệu",
  reviewAndDecide: "Xem & quyết định",
  viewApproved: "Xem chi tiết",
  approveAll: "Duyệt tất cả",
  confirmTitle: "Duyệt tất cả thiết kế còn chờ?",
  running: "Đang duyệt {n} thiết kế… có thể mất vài phút, đừng đóng trang.",
  resultTitle: "Kết quả duyệt tất cả",
  resultApproved: "Đã duyệt",
  resultNotApproved: "Không duyệt được",
  resultSkipped: "Bỏ qua — không còn chờ",
  failedTitle: (n: number) => `${n} thiết kế không duyệt được`,
  failedSeeTable: "Xem lý do từng thiết kế ở bảng “Kết quả duyệt tất cả”.",
  slowOutcome: "Đang xử lý lâu — đã tải lại vòng duyệt, xem kết quả trên từng thiết kế.",
  batchRest:
    "Mỗi lần duyệt tối đa {max} thiết kế. Còn {rest} thiết kế nữa — bấm “Duyệt tất cả” lần nữa khi xong.",
} as const;

/**
 * Bộ lọc "Trạng thái" của danh sách vòng duyệt = tham số `status` của BE `GET /design-review-rounds`
 * (`ReviewRoundStatus`): vắng = cả hai. `WAITING` còn thiết kế chưa quyết định, `DECIDED` vòng đã đóng.
 */
export const DESIGN_ROUND_STATUSES = ["WAITING", "DECIDED"] as const;
export type DesignRoundStatus = (typeof DESIGN_ROUND_STATUSES)[number];
export const DESIGN_ROUND_STATUS_LABELS: Readonly<Record<DesignRoundStatus, string>> = {
  WAITING: DESIGN_ROUND_LABELS.statusOpen,
  DECIDED: DESIGN_ROUND_LABELS.statusDecided,
};

/** Số ký tự tối đa của lý do trả lại / ghi chú duyệt (BE `DesignReviewService.REASON_MAX`). */
export const DESIGN_REASON_MAX = 2000;

/** Cấu hình danh sách lưu theo trình duyệt (số dòng / trang) — tách khỏi `STORAGE_KEYS` chung. */
export const DESIGN_REVIEW_STORAGE_KEYS = {
  roundsConfig: "stockflow:admin:design-review-rounds:config",
  roundsColumns: "stockflow:admin:design-review-rounds:columns",
  salesConfig: "stockflow:admin:design-sales-reviews:config",
  salesColumns: "stockflow:admin:design-sales-reviews:columns",
  projectQuoteRequestsConfig: "stockflow:admin:design-project-quote-requests:config",
  projectQuoteRequestsColumns: "stockflow:admin:design-project-quote-requests:columns",
} as const;

/** Hộp yêu cầu báo giá thiết kế — chỉ còn yêu cầu theo dự án (BE PR #560). */
export const DESIGN_QUOTE_REQUEST_LABELS = {
  navLabel: "Yêu cầu báo giá thiết kế",
  title: "Yêu cầu báo giá thiết kế",
  projectEmptyTitle: "Chưa có yêu cầu báo giá dự án nào",
  projectEmptyDescription: "Yêu cầu báo giá theo dự án của khách sẽ hiện ở đây.",
  /** BE `GET /design-project-quote-requests` không có tham số tìm → ô tìm chỉ lọc trang đang xem, nói rõ ngay trong ô. */
  searchPlaceholder: "Tìm trong trang đang xem: dự án, khách, SKU riêng…",
  /** Lọc tên dự án trên header cột (chỉ trang đang xem). */
  projectFilter: "dự án",
  columnSearch: (label: string) => `Tìm theo tên ${label.toLocaleLowerCase("vi")}…`,
  statusFilter: "Trạng thái",
  statusAll: "Tất cả",
  openChat: "Mở chat",
  createQuote: "Chốt yêu cầu",
  openPricingRequest: "Yêu cầu xin giá",
  viewDetail: "Xem chi tiết",
  close: "Đóng",
  quoteNotApproved: "Thiết kế chưa được duyệt hoặc chưa có SKU riêng — chưa lập báo giá được.",
  /** BE #451: lập báo giá dự án khi còn dòng chưa duyệt (`details.designIds`). */
  quoteNotApprovedNamed: (names: string) =>
    `Chưa lập báo giá được: còn thiết kế chưa duyệt (${names}).`,
  quoteRequestClosed: "Yêu cầu đã được đóng mà không lập báo giá.",
  closeTitle: "Đóng yêu cầu báo giá?",
  closed: "Đã đóng yêu cầu báo giá",
  /** Đóng yêu cầu dự án không báo giá: lý do bắt buộc, khách đọc được (BE #451). */
  closeProjectDescription:
    "Đóng yêu cầu báo giá dự án này mà không lập báo giá. Khách sẽ đọc được lý do bạn ghi dưới đây.",
  closeReasonLabel: "Lý do đóng",
  closeReasonPlaceholder:
    "Ví dụ: khách chưa sửa thiết kế bị trả lại, đã thống nhất qua điện thoại…",
  closeReasonRequired: "Nhập lý do đóng (tối đa 1000 ký tự).",
  closeFailed: "Không đóng được yêu cầu. Thử lại.",
  /** 409 `QUOTE_REQUEST_MERGE_PENDING`: the customer asked to merge this request into a quote — answer that ask first. */
  closeMergePending:
    "Yêu cầu này đang chờ gộp vào báo giá: thêm vào báo giá hoặc từ chối gộp (kèm lý do cho khách) ở báo giá đích, thay vì đóng yêu cầu.",
  closeReason: "Lý do đóng",
  approvedOf: (approved: number, total: number) => `Đã duyệt ${approved}/${total}`,
  // Why "Lập báo giá" is off, without repeating the design status shown beside it.
  blockedPending: "Chưa duyệt",
  blockedVerification: "Chưa xác minh",
  blockedDraft: "Chưa duyệt",
  blockedArchived: "Đã lưu trữ",
  blockedNoSku: "Thiết kế chưa có SKU riêng",
  blockedEmpty: "Dự án chưa có thiết kế",
  moreActions: "Thao tác khác",
  returnReason: "Lý do trả lại",
  /** R5-5: yêu cầu đóng vì đã có báo giá. */
  quotedAs: "Đã báo giá",
  closedByStaff: "Đóng không báo giá",
  columns: {
    customer: "Khách hàng",
    delivery: "Giao mong muốn",
    requestedAt: "Yêu cầu lúc",
    status: "Trạng thái",
    /** Cột thao tác: tiêu đề "Thao tác", không ẩn được (backoffice-erp-ui §6). */
    actions: "Thao tác",
    project: "Dự án",
    designs: "Số thiết kế",
    totalCartons: "Tổng số thùng",
  },
} as const;
