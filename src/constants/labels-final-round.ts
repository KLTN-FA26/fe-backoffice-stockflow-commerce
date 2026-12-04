/** Final backend flow audit, 2026-12-04. */
export const FINAL_ROUND_LABELS = {
  /** `quoteNumber` absent (the 409 or the view did not carry it): name "the base quote" instead of a number. */
  mergePending: (quoteNumber?: string | null) =>
    `Khách đang xin gộp thêm hàng vào ${quoteNumber ? `báo giá ${quoteNumber}` : "báo giá gốc"} — trả lời yêu cầu gộp trước`,
  quoteMergePending: (quoteNumber?: string | null) =>
    `${quoteNumber ? `Báo giá gốc ${quoteNumber}` : "Báo giá gốc"} đang có yêu cầu gộp — thêm vào báo giá hoặc từ chối trước`,
  sampleUnanswered: (code: string) => `Mẫu in ${code} chưa được khách trả lời`,
  sampleAnswered: (code: string) => `Khách đã trả lời mẫu in ${code}`,
  releaseKinds: "Gồm cả giao lại: chuyến riêng hoặc cùng đợt kế",
  mergeAsks: "Xem yêu cầu gộp",
  supplementPreparing: "Đang soạn báo giá bổ sung — khách chưa ký được cho tới khi gửi",
  creditSupplement: (number: string) =>
    `Đơn đang có báo giá bổ sung ${number} — chờ khách quyết định`,
  /** `number` absent: BE hides a quote number the customer was never sent (chat card `merge.quoteNumber`). */
  openQuote: (number?: string | null) => (number ? `Xem ${number}` : "Xem báo giá"),
  signingUnpaid: "Khách chưa trả đủ các đợt đến hạn lúc ký",
  otherSales: "Cần một Sale khác duyệt",
  accountant: "Chờ Kế toán duyệt",
  needsMedia: "Cần thêm ảnh",
  addMedia: "Thêm ảnh",
  noMedia: "Chưa có ảnh",
  sampleNeedsMedia: "Vòng mẫu cần thêm ảnh",
  mediaHint: "Vòng mẫu còn SKU chưa có ảnh — thêm ảnh để khách trả lời.",
  mediaEmpty: "Không có vòng mẫu cần thêm ảnh",
  awaitingReceipt: "Hàng đang trên đường về kho",
  dueAt: (date: string) => `Cần quyết định trước ${date}`,
  redelivery: "Giao lại (chuyến riêng)",
  redeliveryWithBatch: "Giao lại cùng đợt kế",
} as const;
