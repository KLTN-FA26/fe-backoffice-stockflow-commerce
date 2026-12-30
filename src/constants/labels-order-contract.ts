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
    CUSTOMER_NOT_ACTIVE: "Khách chưa ở trạng thái Hoạt động. Kích hoạt hoặc gỡ chặn rồi gửi lại.",
    PAYMENT_SCHEDULE_NEEDS_CREDIT:
      "Khách chưa có hạn mức. Nhờ Kế toán cấp, hoặc đổi đợt sang Trước giao.",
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
    total: "Tổng các đợt",
    orderTotal: "Tổng đơn có thuế",
    difference: (amount: string, excess: boolean) => `Chênh ${amount} (${excess ? "dư" : "thiếu"})`,
    amountMode: { amount: "Số tiền (₫)", percent: "% tổng đơn" },
    /** bo-20: số tiền một đợt tính theo % quy ra (theo tổng có thuế; phần lẻ BE dồn đợt cuối). */
    percentAmount: (amount: string) => `≈ ${amount}`,
  },
  /**
   * Kế hoạch 2 (04/12): "Lập hợp đồng" lập bản nháp theo mặc định (`POST /orders/{id}/contract` không body) rồi mở thẳng
   * form soạn — không hỏi lại, không có bước tóm tắt.
   */
  create: {
    start: "Lập hợp đồng",
    again: "Lập hợp đồng mới",
  },
  /** Một mục "Lịch sử" gộp phiên bản đã gửi và các bản hợp đồng (giao diện 05/12). */
  history: {
    title: "Lịch sử hợp đồng",
    revisions: "Phiên bản đã gửi",
    versions: "Các bản hợp đồng",
    revision: (revision: number | string) => `Phiên bản ${revision}`,
    download: "Tải",
    downloading: "Đang tải…",
    loading: "Đang tải lịch sử…",
    noRevisions: "Chưa có phiên bản đã gửi.",
    noVersions: "Chưa có bản nào.",
    revisionsError: "Không tải được lịch sử phiên bản.",
    versionsError: "Không tải được lịch sử hợp đồng.",
    retry: "Thử lại",
    sent: "Gửi",
    changeRequest: "Yêu cầu sửa",
    cancelled: "Lý do huỷ",
  },
  /** Khối chữ ký: hai thẻ đối xứng, chi tiết kỹ thuật thu gọn (giao diện 05/12). */
  signature: {
    title: "Chữ ký",
    none: "Chưa ghi nhận chữ ký.",
    notSigned: "Chưa ký",
    loadError: "Không tải được chữ ký.",
    retry: "Thử lại",
    signer: "Người ký",
    signerTitle: "Chức vụ",
    signedAt: "Thời điểm ký",
    verification: "Xác minh",
    otp: "Đã xác minh OTP",
    details: "Chi tiết xác thực",
    hide: "Ẩn chi tiết",
    email: "Email",
    ip: "Địa chỉ IP",
    certSubject: "Chủ thể chứng thư",
    certIssuer: "Nơi cấp",
    certExpires: "Chứng thư hết hạn",
    certAtSigning: "Hiệu lực khi ký",
    certValid: "Còn hiệu lực",
    certInvalid: "Hết hiệu lực",
    sha256: "SHA-256",
    verificationCode: "Mã xác minh",
    document: "Tài liệu",
    testShort: "Chứng thư thử, không do tổ chức chứng thực cấp.",
  },
  /** Bảng lịch giao / lịch thanh toán của hợp đồng (bảng chuẩn `DataTable`). */
  schedule: {
    delivery: "Lịch giao",
    payment: "Lịch thanh toán",
    /** Sau ký, các đợt thật đã khác lịch này (tách vì giao thiếu, phụ lục): lịch đã ký vẫn mở lại xem được. */
    signedPayment: "Lịch thanh toán đã ký",
    batch: "Đợt",
    window: "Hạn giao",
    value: "Giá trị đợt",
    valueInfo: "Giải thích giá trị đợt",
    name: "Tên",
    milestone: "Mốc",
    percent: "%",
    amount: "Số tiền",
    due: "Hạn trả",
    deliveryBatch: "Đợt giao",
    overdueDays: (days: number) => `quá hạn ${days} ngày`,
  },
  /** Khối điều khoản + người ký. */
  termsPanel: {
    signers: "Người ký",
    authorization: "Giấy uỷ quyền",
    // P7 (14 BR-37): điều khoản giao thất bại có / không in trên hợp đồng
    clauseYes: "Có",
    clauseNo: "Không",
  },
  /** Khối Hợp đồng (GIAO-DIEN §3.2). */
  section: {
    title: "Hợp đồng",
    ofOrder: (order: string) => `Đơn ${order}`,
    none: "Đơn chưa có hợp đồng.",
    parties: "Các bên",
    seller: "Bên bán",
    buyer: "Bên mua",
    partyName: "Tên",
    taxCode: "Mã số thuế",
    address: "Địa chỉ",
    representative: "Đại diện",
    /** Chỉ hiện khi khác tổng của đơn (đơn đã sửa sau khi hợp đồng ký). */
    total: "Tổng có thuế lúc ký",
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
    titleLooksLikeName: "Chức vụ trông giống tên người, kiểm lại",
    sellerWithoutAuthorization: "Người ký không phải người đại diện, ghi số giấy uỷ quyền",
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
    over: (amount: string) => `Vượt hạn mức ${amount}, gửi sẽ chờ Kế toán duyệt`,
    overdue: (amount: string) => `Khách có ${amount} quá hạn, gửi sẽ chờ Kế toán duyệt`,
    /** The same two where the contract's own notice already says what sending leads to. */
    overShort: (amount: string) => `Vượt hạn mức ${amount}`,
    overdueShort: (amount: string) => `Quá hạn ${amount}`,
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
    /** Chốt 21/12: lịch điền sẵn theo yêu cầu xin giá, Sale đổi số đợt — chỉ cảnh báo. */
    requestMismatch: (requested: number) => `Khác yêu cầu: ${requested} đợt`,
  },
} as const;
