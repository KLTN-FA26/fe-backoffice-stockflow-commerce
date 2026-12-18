/**
 * Words of a quote drawn from a costed pricing request (HOP-DONG-API 2026-12-18 §6; owner decisions 18/12/2026): drawing
 * it, taking a newer revision of the request ("rebase"), and the request facts the quote shows. 1–3 words on screen.
 */

/**
 * Query root of the pricing request screens (`["pricing-requests"]`): drawing or rebasing a quote changes the request's
 * status. Until `QUERY_ROOTS.pricingRequests` exists (shared `lib/api/query-roots.ts`), the quote invalidates by this key.
 */
export const QUOTE_DEAL_PRICING_REQUESTS_ROOT = ["pricing-requests"] as const;

/** URL parameter of the draw screen (`/admin/quotes/create?pricingRequestId=…`). */
export const QUOTE_DEAL_PARAMS = { pricingRequestId: "pricingRequestId" } as const;

export const QUOTE_DEAL_LABELS = {
  drawn: "Đã lập báo giá nháp.",
  rebased: "Đã cập nhật theo yêu cầu mới.",
  /** The draw screen opened without a pricing request (a quote is never created by hand). */
  drawNeedsRequest: "Lập báo giá từ một yêu cầu giá đã có giá vốn.",
  drawing: "Đang lập báo giá…",
  drawFailed: "Không lập được báo giá",
  /** A newer revision of the request is waiting (`pricingRequest.pendingRevision`). */
  pending: {
    costed: (revisionNo: number) => `Yêu cầu bản ${revisionNo} đã có giá`,
    waiting: (revisionNo: number) => `Yêu cầu bản ${revisionNo} đang tính giá`,
    take: "Cập nhật theo bản mới",
  },
  /** The quote's own request was superseded (send refused, 409 QUOTE_PRICING_REQUEST_SUPERSEDED). */
  superseded: "Yêu cầu đã có bản mới",
  supersededSend: "Yêu cầu giá đã có bản mới — cập nhật báo giá theo bản mới",
  requestOf: (number: string, revisionNo: number) =>
    revisionNo > 1 ? `${number}/${revisionNo}` : number,
} as const;

/** The pricing request statuses this screen reads (the request's enum belongs to the pricing request screens). */
export const QUOTE_DEAL_REQUEST_STATUS = {
  COSTED: "COSTED",
  SUPERSEDED: "SUPERSEDED",
} as const;

/** Fallback sentences by error code when the BE sends no Vietnamese message (HOP-DONG-API 2026-12-18 §12). */
export const QUOTE_DEAL_ERROR_MESSAGES = {
  QUOTE_DELIVERY_ADDRESS_FIXED:
    "Đơn giao tới địa chỉ khách đã chấp nhận trên báo giá; muốn đổi thì đổi địa chỉ sau khi lên đơn.",
  QUOTE_CONVERSION_ADDRESS_REQUIRED:
    "Báo giá này chưa có địa chỉ giao: chọn địa chỉ giao của khách cho đơn.",
  QUOTE_LINE_FROM_PRICING_REQUEST:
    "Dòng, số thùng và đợt giao là của yêu cầu giá — không sửa ở đây.",
  QUOTE_PRICING_REQUEST_SUPERSEDED:
    "Yêu cầu giá đã có bản mới — cập nhật báo giá theo bản mới rồi gửi.",
  QUOTE_PRICING_REQUEST_NOT_A_REVISION:
    "Yêu cầu này không phải bản mới của yêu cầu giá của báo giá.",
  PRICING_REQUEST_NOT_COSTED: "Yêu cầu giá chưa có giá vốn.",
  PRICING_REQUEST_STATE_INVALID: "Yêu cầu giá vừa đổi trạng thái — tải lại trang.",
  PRICING_REQUEST_NOT_FOUND: "Không tìm thấy yêu cầu giá.",
} as const;
