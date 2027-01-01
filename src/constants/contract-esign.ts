/** HOP-DONG-API.md (2026-11-28): shared wire values and limits. */
export const CONTRACT_TERMS_REVIEW = ["NONE", "PENDING", "APPROVED", "REJECTED"] as const;
export const CONTRACT_ESIGN_PERMISSIONS = {
  terms: "sales-contract-terms:APPROVE",
  signature: "sales-contract-signatures:APPROVE",
} as const;
export const CONTRACT_ESIGN_LIMITS = {
  /** BE `ContractDraft`: at most 20 delivery batches, at most 20 installments. */
  batches: 20,
  specialTerms: 4000,
  penaltyPercent: 8,
  quantityTolerancePercent: 10,
  /** P7 (hợp đồng API P7 §D, 14 BR-50; GT-19): hạn khách chọn hướng giao thiếu, 1–30 ngày, mặc định 7. */
  shortfallChoiceDaysMin: 1,
  shortfallChoiceDays: 30,
  shortfallChoiceDaysDefault: 7,
  warrantyMonths: 36,
  signer: 300,
  companySigner: 200,
  authorization: 200,
  rejectNote: 500,
  extendDays: 60,
  pdfBytes: 20 * 1024 * 1024,
} as const;
export const CONTRACT_ESIGN_PATHS = {
  list: "/sales-contracts",
  summary: "/sales-contracts/summary",
  route: "/admin/sales/contracts",
  storage: "stockflow:admin:sales:contracts:config",
  statsStorage: "stockflow:admin:sales:contracts:stats",
  contract: (orderId: string, suffix: string) =>
    `/orders/${encodeURIComponent(orderId)}/contract${suffix}`,
  portal: (orderId: string, suffix = "") =>
    `/orders/me/${encodeURIComponent(orderId)}/contract${suffix}`,
} as const;
export const CONTRACT_TERMS_LABELS = {
  NONE: "Chưa gửi duyệt điều khoản",
  PENDING: "Chờ duyệt điều khoản",
  APPROVED: "Đã duyệt điều khoản",
  REJECTED: "Điều khoản bị từ chối",
} as const;
export const CONTRACT_ESIGN_LABELS = {
  title: "Hợp đồng",
  terms: "Điều khoản",
  signers: "Người ký",
  specialTerms: "Thoả thuận riêng",
  nonstandard: "Khác chuẩn",
  default: "Theo cấu hình hệ thống",
  overdue: "Quá hạn ký",
  penaltyPercent: "Phạt vi phạm (%)",
  quantityTolerancePercent: "Dung sai số lượng (%)",
  /** P7 (✅ 11/12/2026 — GT-18, 14 BR-50): giữ tên ô, nghĩa mới — ngưỡng thiếu nhỏ khi giao thì bớt. */
  quantityToleranceHint:
    "Ngưỡng thiếu nhỏ khi giao: số thùng thiếu do bên bán ≤ dung sai (theo % số thùng của lô giao, làm tròn xuống) thì bắt buộc bớt, không giao bù. Không cho phép giao thiếu tuỳ ý. In trong điều khoản giao nhận.",
  shortfallChoiceDays: "Hạn chọn hướng giao thiếu (ngày)",
  shortfallChoiceDaysHint:
    "Số ngày khách được chọn giao bù / bớt trên thẻ “Giao thiếu N thùng”, tính từ ngày giao; quá hạn mặc định bớt. Mặc định 7.",
  failedDeliveryFeeClause: "Điều khoản giao thất bại",
  failedDeliveryFeeClauseHint:
    "In điều khoản phí giao thất bại / giao lại do lỗi bên mua. Không có điều khoản thì phí giao lại phải bằng 0.",
  warrantyMonths: "Bảo hành (tháng)",
  sellerSignerName: "Họ tên người ký bên bán",
  sellerSignerTitle: "Chức danh bên bán",
  authorizationRef: "Số giấy uỷ quyền",
  buyerSignerName: "Họ tên người ký bên mua",
  buyerSignerTitle: "Chức danh bên mua",
  review: "Gửi duyệt điều khoản",
  approve: "Duyệt điều khoản",
  reject: "Từ chối điều khoản",
  withdraw: "Rút lại yêu cầu duyệt",
  extend: "Gia hạn ký",
  companySign: "Ký phía công ty",
  external: "Tải bản để ký ngoài",
  upload: "Tải lên bản đã ký số",
  revisions: "Lịch sử phiên bản",
  signatures: "Chữ ký",
  valid: "Chữ ký số hợp lệ",
  matches: "Khớp bản đã gửi",
  scan: "Bản scan, không có chữ ký số",
  test: "Chứng thư dùng thử",
  chain: "Chưa kiểm chuỗi chứng thư",
  testWarning:
    "Chứng thư số dùng thử của hệ thống, không do tổ chức cung cấp dịch vụ chứng thực chữ ký số cấp.",
  certificateMissing:
    "Chưa có thông tin chứng thư trước khi ký. Chữ ký hệ thống có thể dùng chứng thư thử; hãy kiểm tra kết quả sau khi ký.",
  /** The certificate the company signs with, in the signing dialog. */
  certificate: {
    subject: "Chứng thư của",
    issuer: "Nơi cấp",
    serial: "Số chứng thư",
    validity: "Hiệu lực",
    from: (date: string) => `từ ${date}`,
    until: (date: string) => `đến ${date}`,
    between: (from: string, until: string) => `${from} đến ${until}`,
  },
  fourEyes:
    "Người lập hoặc gửi hợp đồng không được ký phía công ty. Vui lòng chuyển cho người được uỷ quyền khác.",
  unavailable: "Chức năng này chưa khả dụng.",
  success: "Đã cập nhật hợp đồng.",
  failure: "Không thể cập nhật hợp đồng. Vui lòng thử lại.",
  pendingTerms: "Chờ duyệt điều khoản",
  /** Under a term that departs from the standard: what the standard is. */
  standard: (value: string) => `Chuẩn: ${value}`,
  noSpecialTerms: "không có",
  signed: "Đã ký.",
  /** One contract's terms review: who asked and when, and what came of it. */
  termsReview: {
    requestedAt: "Gửi duyệt lúc",
    requestedBy: "Người gửi duyệt",
    approved: (at: string | null) =>
      at ? `Đã duyệt điều khoản lúc ${at}.` : "Đã duyệt điều khoản.",
    rejected: (at: string | null) =>
      at ? `Điều khoản bị từ chối lúc ${at}.` : "Điều khoản bị từ chối.",
    reason: "Lý do:",
    note: "Ghi chú:",
    edit: "Sửa hợp đồng",
  },
  signBy: "Hạn ký",
  awaitingCompany: "Chờ công ty ký",
  salesOwner: "Sale phụ trách",
  statsLabel: "Thống kê hợp đồng",
  /** `GET /sales-contracts/summary` không nhận bộ lọc nào: thống kê luôn là của mọi khách (§E2, B4). */
  statsAllCustomers: "Số của toàn công ty, không theo lọc “Khách của tôi” của danh sách.",
  statsUnfiltered: "Số của toàn công ty, không theo bộ lọc của danh sách.",
} as const;
/** The confirm dialogs name the contract they act on: the page behind is dimmed. */
export const CONTRACT_ESIGN_DIALOGS = {
  review: {
    title: (contractNumber: string) => `Gửi duyệt điều khoản ${contractNumber}?`,
    description:
      "Hợp đồng khoá sửa tới khi Quản lý kinh doanh trả lời. Được duyệt rồi mới gửi khách.",
  },
  approve: {
    title: (contractNumber: string) => `Duyệt điều khoản ${contractNumber}?`,
    description: "Duyệt rồi Sale gửi được hợp đồng cho khách.",
  },
  reject: {
    title: (contractNumber: string) => `Từ chối điều khoản ${contractNumber}?`,
    description: "Hợp đồng về lại Sale để sửa. Sale đọc được lý do này.",
  },
  withdraw: {
    title: (contractNumber: string) => `Rút lại yêu cầu duyệt ${contractNumber}?`,
    description: "Hợp đồng mở lại để sửa. Muốn gửi thì phải xin duyệt lại.",
  },
  companySign: {
    title: (contractNumber: string) => `Ký ${contractNumber} phía công ty?`,
    description:
      "Hợp đồng có hiệu lực sau khi công ty ký. Kiểm tra người ký và chứng thư trước khi ký.",
  },
  customer: "Khách",
  total: "Tổng có thuế",
  deviations: "Điều khoản khác chuẩn",
} as const;
export const CONTRACT_ESIGN_ERRORS: Readonly<Record<string, string>> = {
  SALES_CONTRACT_STATUS_INVALID: "Trạng thái hiện tại của hợp đồng không cho phép thao tác này",
  CONTRACT_OTP_INVALID: "Mã xác nhận không đúng",
  CONTRACT_OTP_EXPIRED: "Mã xác nhận đã hết hạn hoặc không còn dùng được; vui lòng yêu cầu mã mới",
  CONTRACT_OTP_TOO_MANY: "Bạn đã yêu cầu mã xác nhận quá nhiều lần; vui lòng thử lại sau",
  CONTRACT_TERMS_REVIEW_PENDING:
    "Hợp đồng đang chờ duyệt điều khoản. Rút lại yêu cầu duyệt trước khi sửa.",
  CONTRACT_TERMS_REVIEW_NOT_PENDING:
    "Hợp đồng không còn chờ duyệt điều khoản. Vui lòng kiểm tra dữ liệu mới.",
  CONTRACT_TERMS_REVIEW_NOT_NEEDED: "Hợp đồng dùng điều khoản chuẩn, không cần gửi duyệt.",
  CONTRACT_TERMS_REVIEW_REQUIRED: "Cần duyệt điều khoản khác chuẩn trước khi gửi hợp đồng.",
  CONTRACT_TERMS_REVIEW_SELF:
    "Người lập hoặc gửi duyệt hợp đồng không tự duyệt được điều khoản. Cần Quản lý kinh doanh khác.",
  CONTRACT_SIGNER_IS_AUTHOR: CONTRACT_ESIGN_LABELS.fourEyes,
  CONTRACT_SIGNED_FILE_REJECTED:
    "Bản ký số bị từ chối: chữ ký không hợp lệ hoặc nội dung không khớp bản đã gửi.",
  CONTRACT_NOT_SIGNABLE: "Hợp đồng không còn ở trạng thái cho phép ký.",
  CONTRACT_SIGN_DEADLINE_PASSED: "Đã quá hạn ký. Vui lòng gia hạn trước khi khách ký.",
  OPTIMISTIC_LOCK:
    "Hợp đồng vừa thay đổi. Đã tải lại dữ liệu, vui lòng kiểm tra trước khi tiếp tục.",
};
