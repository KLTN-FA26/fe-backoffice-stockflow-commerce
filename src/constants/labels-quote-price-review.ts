/**
 * Duyệt giá báo giá (kltn-docs 14 BR-10; BE B2.3, ADR-0021: `QuoteFloorCheck`, `QuotePriceReviews`, `QuoteService
 * .approvePrice`). Khi Sales gửi, từng bậc giá của từng dòng (và phí khuôn) được đo với khung giá từ giá vốn của SKU:
 * dưới giá sàn → báo giá ở lại Nháp, chờ Quản lý kinh doanh duyệt; người gửi duyệt không tự duyệt được. Quản lý kinh doanh
 * thấy giá vốn và biên (`GET /quotes/{id}/price-review/margins`); duyệt giá dưới giá vốn phải ghi lý do, và chọn cho Sales
 * đọc ghi chú hay không (`noteToSales`). Sales không bao giờ thấy giá vốn (BR-Q10).
 */

import { QUOTE_PRICE_REVIEW_LIMITS } from "./numbers";

/** BE `QuoteResponse.PriceReview.outcome`. */
export const QUOTE_PRICE_REVIEW_OUTCOMES = [
  "PENDING",
  "APPROVED",
  "REJECTED",
  "WITHDRAWN",
] as const;
export type QuotePriceReviewOutcome = (typeof QUOTE_PRICE_REVIEW_OUTCOMES)[number];

export const QUOTE_PRICE_REVIEW_LABELS = {
  badge: "Chờ duyệt giá",
  filter: "Chờ duyệt giá",
  filterSummary: "Duyệt giá",
  filterAll: "Tất cả",
  outcome: {
    PENDING: "Chờ duyệt giá",
    APPROVED: "Đã duyệt giá",
    REJECTED: "Giá bị từ chối",
    WITHDRAWN: "Đã rút lại yêu cầu duyệt",
  } satisfies Record<QuotePriceReviewOutcome, string>,
  section: {
    checkTitle: "Kiểm tra giá",
    reviewTitle: "Giá gửi duyệt",
    caption: "Bậc giá so với khung giá",
    lineHeader: "Dòng",
    tierHeader: "Từ (thùng)",
    /** Per piece (BE `PriceCheckTier.unitPrice`): the unit in the header, as "Từ (thùng)" beside it. */
    priceHeader: "Đơn giá (₫/cái)",
    /** ADR-0021: the band of the break, from the SKU's cost — Sales read floor and suggestion only (BR-Q10). */
    floorHeader: "Giá sàn (₫/cái)",
    suggestedHeader: "Giá đề xuất (₫/cái)",
    verdictHeader: "Khung giá",
    statusHeader: "Duyệt",
    needsApproval: "Cần duyệt",
    approved: "Đã duyệt",
    approvedTitle: "Giá đã duyệt",
    ok: "Đạt",
    cartons: (cartons: number) => `${cartons.toLocaleString("vi-VN")} thùng`,
    belowFloor: "Dưới giá sàn",
    /** bo-09: tóm tắt một dòng thay cho bảng toàn "Đạt". */
    allOk: (ok: number, total: number) => `${ok}/${total} dòng đạt giá`,
    someNeedApproval: (count: number, total: number) => `${count}/${total} dòng cần duyệt`,
    showDetails: "Xem chi tiết",
    hideDetails: "Ẩn chi tiết",
  },
  notice: {
    willNeedApproval: "Gửi sẽ chờ Quản lý kinh doanh duyệt giá trước khi tới khách.",
    approved: (by: string, at: string) => `Giá đã được ${by} duyệt lúc ${at}.`,
    rejected: (by: string, at: string) => `Giá bị ${by} từ chối lúc ${at}.`,
    withdrawn: (at: string) => `Yêu cầu duyệt giá đã được rút lại lúc ${at}.`,
    reason: "Lý do:",
    note: "Ghi chú:",
    overdue: "Quá hạn",
    editQuote: "Sửa báo giá",
    self: "Bạn là người gửi duyệt báo giá này — người khác duyệt hoặc từ chối giá.",
    someone: "một người",
  },
  action: {
    sendForApproval: "Gửi duyệt giá",
    withdraw: "Rút lại",
    approve: "Duyệt giá",
    reject: "Từ chối",
  },
  sendDialog: {
    approvalTitle: "Gửi Quản lý kinh doanh duyệt giá?",
    approvalDescription:
      "Có giá hoặc phí khuôn dưới giá sàn nên phải chờ duyệt. Duyệt xong khách nhận ngay, trong lúc chờ không sửa được.",
    approvalConfirm: "Gửi duyệt giá",
  },
  withdrawDialog: {
    title: "Rút lại yêu cầu duyệt giá?",
    description: "Báo giá trở về nháp để sửa. Muốn gửi lại thì bấm gửi như bình thường.",
    confirm: "Rút lại",
  },
  approveDialog: {
    title: (quoteNumber: string) => `Duyệt giá ${quoteNumber}?`,
    description: "Báo giá được gửi cho khách ngay sau khi duyệt.",
    /** The prices being let through, each with what it is measured against. */
    flagged: "Giá dưới sàn",
    fromCartons: (cartons: number) => `Từ ${cartons} thùng`,
    perPiece: (price: string) => `${price}/cái`,
    floor: (price: string) => `Sàn ${price}`,
    margin: (percent: string) => `biên ${percent}`,
    plateCost: (cost: string) => `Chi phí khuôn ${cost}`,
    noteLabel: "Ghi chú",
    /** BR-Q15: dưới giá vốn thì ghi chú là lý do, bắt buộc (BE 400 QUOTE_BELOW_COST_REASON_REQUIRED). */
    belowCostNoteLabel: "Lý do duyệt dưới giá vốn",
    belowCostRequired: "Duyệt giá dưới giá vốn phải ghi lý do.",
    noteToSales: "Sale đọc được",
    notReady: "Có bậc chưa có giá vốn",
    loadingMargins: "Đang tải biên",
    confirm: "Duyệt giá",
  },
  rejectDialog: {
    title: (quoteNumber: string) => `Từ chối giá ${quoteNumber}?`,
    description: "Báo giá trở về nháp để Sale sửa giá rồi gửi lại.",
    reasonLabel: "Lý do từ chối",
    reasonRequired: "Nhập lý do từ chối giá",
    confirm: "Từ chối giá",
  },
  toast: {
    sentForApproval: "Đã gửi Quản lý kinh doanh duyệt giá.",
    sentToCustomer: "Đã gửi báo giá cho khách.",
    approved: "Đã duyệt giá — báo giá đã gửi cho khách.",
    rejected: "Đã từ chối giá — báo giá trở về nháp.",
    withdrawn: "Đã rút lại yêu cầu duyệt giá.",
  },
  nextStep: {
    /** A priced draft whose send waits for the Sales Manager (`priceCheck.needsApproval`): the button is "Gửi duyệt giá". */
    needsApproval: "Cần duyệt giá",
    pending: "Chờ Quản lý kinh doanh duyệt giá. Cần sửa thì Rút lại.",
  },
  /** Ai gửi duyệt, lúc nào, hạn (BE `PriceReview`). */
  facts: {
    label: "Lượt gửi duyệt",
    submittedBy: "Người gửi",
    submittedAt: "Gửi lúc",
    dueAt: "Hạn duyệt",
    /** What approving sends to the customer (the quote's own total, with tax). */
    total: "Tổng có thuế",
    customer: "Khách",
    decidedBy: "Người quyết",
    decidedAt: "Quyết lúc",
  },
  /** Khối biên của Quản lý kinh doanh (BE `QuotePriceReviewMarginsResponse`). */
  margins: {
    caption: "Giá vốn và biên theo bậc",
    plateCaption: "Phí khuôn so với chi phí khuôn",
    figuresAt: "Số liệu",
    belowCost: "Dưới giá vốn",
    notReady: "Thiếu giá vốn",
    loading: "Đang tải biên",
    loadError: "Không tải được giá vốn và biên.",
    retry: "Thử lại",
    unitCost: "Giá vốn (₫/cái)",
    /** Ahead of a cost that opens the SKU's cost sheets, for a screen reader. */
    openCost: (sku: string) => `Mở giá vốn của ${sku}:`,
    /** Two bases side by side: the margin is on the price, the band's percentages are added to the cost. */
    margin: "Biên (trên giá)",
    zone: "Vùng",
    layer: "Khung (cộng trên vốn)",
    markup: (min: string, target: string) => `+${min}% / +${target}%`,
    submitted: (value: string) => `Lúc gửi ${value}`,
    plateFee: "Phí khuôn",
    plateCost: "Chi phí khuôn",
    makings: "Lần làm khuôn",
    makingsChanged: "Đã đổi từ lúc gửi",
    noMakings: "Không còn lần làm",
  },
  noteTooLong: `Tối đa ${QUOTE_PRICE_REVIEW_LIMITS.noteMax} ký tự`,
} as const;
