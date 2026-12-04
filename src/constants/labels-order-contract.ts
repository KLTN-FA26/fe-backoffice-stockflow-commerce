/**
 * Chữ của khối Hợp đồng ở chi tiết đơn (docs 14 §4.3 bước 11–14): lý do khoá "Gửi hợp đồng", câu BE từ chối khi gửi, nhãn
 * thẻ đợt thanh toán. Nhãn trạng thái hợp đồng ở `./orders`.
 */

/** Số đợt giao → "đợt 1, đợt 2". */
const batches = (seqs: readonly number[]) => seqs.map((seq) => `đợt ${seq}`).join(", ");

export const ORDER_CONTRACT_LABELS = {
  /** Một dòng dưới nút "Gửi hợp đồng" khi chưa gửi được (R7). */
  sendBlocked: {
    missing: (seqs: readonly number[]) => `Còn thiếu: cửa sổ giao ${batches(seqs)}.`,
    past: (seqs: readonly number[]) =>
      `Cần sửa: cửa sổ giao ${batches(seqs)} bắt đầu trước hôm nay.`,
  },
  /**
   * Gửi bị BE từ chối vì điều kiện FE không biết trước (hợp đồng / khách không có trường báo): nói vì sao và ai gỡ
   * (docs 15 BR-12, 18 BR-03; BE `SalesContractService.send`).
   */
  sendRefused: {
    CUSTOMER_NOT_ACTIVE: "Khách chưa Hoạt động — kích hoạt / gỡ chặn rồi gửi lại.",
    PAYMENT_SCHEDULE_NEEDS_CREDIT:
      "Khách chưa có hạn mức — nhờ Kế toán cấp, hoặc đổi đợt sang Trước giao.",
  },
  sendRefusedFields: "Huỷ hộp thoại, bấm Sửa để chỉnh rồi gửi lại.",
  /** Hai điều khoản số cuối hợp đồng (S06-8): bắt buộc (dấu *), đơn vị là hậu tố trong ô. */
  terms: {
    rounds: { label: "Số lần in mẫu miễn phí", unit: "lần" },
    returnWindow: { label: "Thời hạn khiếu nại", unit: "ngày" },
  },
  plan: {
    name: "Tên đợt",
    milestone: "Mốc",
    value: "Giá trị",
    days: "Hạn (ngày)",
    batch: "Gắn đợt giao",
    amountMode: { amount: "Số tiền (₫)", percent: "% tổng đơn" },
    /** bo-20: số tiền một đợt tính theo % quy ra (theo tổng có thuế; phần lẻ BE dồn đợt cuối). */
    percentAmount: (amount: string) => `≈ ${amount}`,
  },
  /**
   * bo-19: xác nhận trước khi lập hợp đồng nháp — bấm là BE lập ngay (`POST /orders/{id}/contract` không body: một đợt giao
   * cho cả đơn, lịch thanh toán mặc định của khách, số lần in mẫu theo cấu hình).
   */
  create: {
    title: (orderNumber: string) => `Lập hợp đồng nháp cho đơn ${orderNumber}?`,
    description: "Lập bản nháp theo mặc định; chưa gửi khách.",
    total: "Tổng đơn (có thuế)",
    lines: "Số dòng hàng",
    batches: "Lịch giao",
    batchesValue: "1 đợt giao cho cả đơn (sửa được)",
    plan: "Lịch thanh toán",
    planValue: "Theo mặc định của khách (sửa được)",
    confirm: "Lập hợp đồng",
    cancel: "Huỷ",
    /** Ngay sau khi lập: mời xem lại trước khi gửi. */
    created: (contractNumber: string) => `Đã lập HĐ nháp ${contractNumber} — xem lại rồi gửi.`,
  },
  history: { title: "Lịch sử hợp đồng" },
  /** Khối Hợp đồng (GIAO-DIEN §3.2). */
  section: {
    title: "Hợp đồng",
    none: "Đơn chưa có hợp đồng.",
    parties: "Các bên",
    seller: "Bên bán",
    buyer: "Bên mua",
    /** L17: `totals.netAmount` = tiền hàng + phí, trước thuế. */
    net: "Tiền hàng và phí",
    tax: "Thuế",
    total: "Tổng có thuế",
    rounds: "In mẫu miễn phí",
    returnWindow: "Hạn khiếu nại",
    sentAt: "Ngày gửi",
    signedOn: "Ngày ký",
    customerSignedAt: "Khách ký lúc",
    signedFile: "File đã ký",
    cancellationReason: "Lý do huỷ",
    days: (days: number) => `${days} ngày`,
    defaultDays: (days: number) => `${days} ngày (mặc định)`,
    legal: "Nhập thông tin pháp lý",
  },
  /** F7 / L14: người ký điền sẵn từ người đại diện; cảnh báo mềm, không chặn. */
  signers: {
    bothRequired: "Nhập cả họ tên và chức vụ (để trống cả hai = người đại diện)",
    titleLooksLikeName: "Chức vụ trông giống tên người — kiểm lại",
    sellerWithoutAuthorization: "Người ký không phải người đại diện — ghi số giấy uỷ quyền",
    representative: (name: string) => `Người đại diện: ${name}`,
  },
  /**
   * bo-20: công nợ của khách cạnh lịch thanh toán (BE `GET /orders/credit-position/{customerId}`) — phần trả sau giao của
   * hợp đồng này cộng dư nợ so với hạn mức, như BE kiểm khi gửi (15 BR-10, BR-11).
   */
  credit: {
    title: "Công nợ của khách",
    limit: "Hạn mức",
    noCredit: "Không bán trả sau",
    exposure: "Dư nợ hiện tại",
    deferred: "Hợp đồng này trả sau giao",
    remaining: "Còn lại sau hợp đồng",
    over: (amount: string) => `Vượt hạn mức ${amount} — gửi sẽ chờ Kế toán duyệt`,
    overdue: (amount: string) => `Khách có ${amount} quá hạn — gửi sẽ chờ Kế toán duyệt`,
    loading: "Đang tải công nợ của khách…",
    error: "Không tải được công nợ của khách.",
    retry: "Thử lại",
  },
  /**
   * CT2 (HOP-DONG-API-2 §C2, E-BO5, QUYET-DINH C1): the quote's planned batch count against the contract's rows. A
   * warning while drafting and at send, never a block; the system never splits cartons into batches.
   */
  batchPlan: {
    mismatch: (planned: number, scheduled: number) =>
      `Báo giá dự kiến ${planned} đợt, hợp đồng có ${scheduled} đợt`,
    prefill: (planned: number) => `Tạo ${planned} đợt`,
  },
} as const;
