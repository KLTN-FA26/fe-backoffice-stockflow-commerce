/**
 * Lịch giao của đơn + dời cửa sổ giao (docs 17 §4.5, §5.5, BR-28, BR-29; BE `DeliveryBatchController`). Trạng thái
 * hiển thị của đợt do hệ thống tính (§5.5) — FE chỉ hiện, không ai chuyển tay.
 */

/** BE `DeliveryBatchService.BatchState` → nhãn Việt kèm mã nguyên văn docs §5.5. */
export const DELIVERY_BATCH_STATE_LABELS = {
  AWAITING_STOCK: "Chờ hàng",
  READY: "Sẵn sàng",
  IN_DELIVERY: "Đang giao",
  DELIVERED: "Đã giao",
  CLOSED: "Đã đóng",
  UNKNOWN: "Không rõ",
} as const;

/** Mã `Awaiting Stock` … của docs §5.5 (hiện trong tooltip để đối chiếu docs). */
export const DELIVERY_BATCH_STATE_CODES = {
  AWAITING_STOCK: "Awaiting Stock",
  READY: "Ready",
  IN_DELIVERY: "In Delivery",
  DELIVERED: "Delivered",
  CLOSED: "Closed",
  UNKNOWN: "Unknown",
} as const;

/** BE `WindowChangeReason` (docs 17 BR-28). */
export const WINDOW_CHANGE_REASONS = ["CUSTOMER_REQUEST", "SELLER_DELAY"] as const;
export const WINDOW_CHANGE_REASON_LABELS = {
  CUSTOMER_REQUEST: "Khách xin dời / đồng ý nhận sớm",
  SELLER_DELAY: "Bên bán giao trễ (ví dụ sản xuất trễ)",
} as const;

export const DELIVERY_SCHEDULE_LABELS = {
  title: "Lịch giao",
  loading: "Đang tải lịch giao…",
  failed: "Không tải được lịch giao của đơn.",
  contract: (contractNumber: string) => `Hợp đồng ${contractNumber}`,
  batch: (seq: number) => `Đợt ${seq}`,
  window: "Cửa sổ giao",
  contractWindow: (range: string) => `Theo hợp đồng: ${range}`,
  moved: "Đã dời",
  late: "Trễ",
  lateHint: "Quá hạn giao",
  released: (when: string) => `Đã có lệnh xuất kho ${when}`,
  notReleased: "Chưa có lệnh xuất kho",
  cartonsHeader: "Thùng theo SKU",
  cartons: (held: number, total: number) => `${held}/${total} thùng đã giữ`,
  noLines: "Đợt không có dòng hàng.",
  lockedHint: "Không dời được",
  history: "Lịch sử dời cửa sổ",
  historyEntry: (oldRange: string, newRange: string) => `${oldRange} → ${newRange}`,
  /** Bằng chứng là tin nhắn chat của khách: nêu nội dung và giờ gửi, không bao giờ hiện mã tin nhắn. */
  evidenceMessage: (when: string) => `Tin nhắn chat của khách lúc ${when}`,
  /** BE chưa gửi nội dung tin (bản BE cũ): vẫn nêu là tin nhắn chat của khách, không hiện mã. */
  evidenceMessageGeneric: "Tin nhắn chat của khách",
  evidenceMessageText: (text: string) => `“${text}”`,
  /** Tin có tệp mà không có chữ, hoặc tin khách đã thu hồi sau khi Sale dùng làm bằng chứng. */
  evidenceMessageAttachment: "Tệp khách gửi trong chat",
  evidenceMessageGone: "Khách đã thu hồi tin nhắn này",
  evidenceFile: (name: string) => `Tệp: ${name}`,
  changedAt: (when: string) => `lúc ${when}`,
  changedBy: (name: string) => `bởi ${name}`,
  /** Ghi chú cuối panel — vì sao người không có quyền sửa hợp đồng không thấy nút "Dời cửa sổ giao". */
  readOnly: "Chỉ Sales dời được",
} as const;

export const WINDOW_CHANGE_LABELS = {
  button: "Dời cửa sổ giao",
  title: "Dời cửa sổ giao",
  description: (seq: number, orderNumber: string) => `Đợt ${seq} · đơn ${orderNumber}`,
  submit: "Dời cửa sổ giao",
  success: "Đã dời cửa sổ giao",
  failedTitle: "Không dời được cửa sổ giao",
  startLabel: "Từ ngày",
  endLabel: "Đến ngày",
  /** Kế hoạch 2 §B (04/12): một ngày X — giao lúc nào cũng được, quá X là trễ; gửi BE windowStart = windowEnd = X. */
  deadlineLabel: "Giao chậm nhất",
  reasonLabel: "Lý do",
  reasonPlaceholder: "Chọn lý do",
  noteLabel: "Ghi chú",
  notePlaceholder: "Ví dụ: khách đồng ý nhận sớm trong chat ngày…",
  /** BR-28: bằng chứng là MỘT trong hai — tệp hoặc tin nhắn chat do chính khách gửi. */
  evidenceLabel: "Bằng chứng khách đồng ý",
  evidenceKindFile: "Tệp đính kèm (email, văn bản xác nhận)",
  evidenceKindMessage: "Tin nhắn của khách",
  /** Chọn tin nhắn của khách trong chat (BE `…/window-change/evidence/messages`, docs 17 BR-28). */
  message: {
    label: "Tin nhắn khách đã đồng ý",
    placeholder: "Chọn tin nhắn của khách",
    searchPlaceholder: "Gõ để tìm trong tin nhắn của khách",
    hint: "Tin do khách gửi",
    loading: "Đang tải tin nhắn của khách…",
    loadError: "Không tải được tin nhắn của khách. Bấm để thử lại.",
    /**
     * BE gives an empty list both when the customer has no usable message and when the caller may not read that
     * customer's chat (BE-2 review S2-2): the two cannot be told apart, so say what is certain and point to the file.
     */
    empty:
      "Không có tin nhắn bạn được xem — chọn “Tệp đính kèm” để đính email hoặc văn bản xác nhận.",
    noMatch: "Không có tin nhắn nào khớp.",
    attachmentOnly: "Tệp khách gửi trong chat",
    optionMeta: (when: string, subject: string | null) => (subject ? `${when} · ${subject}` : when),
    forbidden: "Không có quyền xem tin nhắn của khách",
  },
  /** Bằng chứng là tệp (BE: tải thẳng lên kho rồi gửi `evidenceUploadId`, docs 17 BR-28). */
  file: {
    label: "Tệp bằng chứng",
    hint: "PDF, Word, Excel hoặc ảnh JPEG / PNG chụp văn bản, tối đa 25 MB.",
    choose: "Chọn tệp",
    change: "Chọn tệp khác",
    remove: "Bỏ tệp",
    retry: "Thử lại",
    hashing: "Đang kiểm tra tệp…",
    declaring: "Đang chuẩn bị tải lên…",
    uploading: (percent: number) => `Đang tải lên ${percent}%`,
    done: (name: string) => `Đã tải lên: ${name}`,
    /** Kiểm ở FE trước khi xin đường tải. */
    typeNotAccepted: "Loại tệp không được nhận — chọn PDF, Word, Excel hoặc ảnh JPEG / PNG.",
    tooLarge: "Tệp quá lớn — tối đa 25 MB.",
    empty: "Tệp trống — chọn tệp khác.",
    /** Lỗi BE trả khi xin đường tải (`…/evidence/uploads`) — câu Việt, không hiện message tiếng Anh. */
    unsupportedType: "Máy chủ không nhận loại tệp này — chọn PDF, Word, Excel hoặc ảnh JPEG / PNG.",
    payloadTooLarge: "Máy chủ từ chối vì tệp quá lớn — tối đa 25 MB.",
    invalidDeclaration: "Thông tin tệp không hợp lệ — chọn lại tệp.",
    rateLimited: "Đã tải lên quá nhiều tệp trong giờ này — thử lại sau.",
    batchGone:
      "Đợt giao không còn nhận được bằng chứng (đã bàn giao, đã đóng hoặc không còn). Tải lại trang.",
    forbidden: "Bạn không có quyền đính kèm bằng chứng — chỉ nhân viên Sale làm được.",
    storageUnavailable: "Kho lưu trữ tệp tạm thời không dùng được — thử lại sau ít phút.",
    network: "Không kết nối được — kiểm tra mạng rồi thử lại.",
    storageRefused:
      "Kho lưu trữ từ chối tệp (đường tải đã hết hạn hoặc tệp bị đổi). Chọn lại tệp để tải lại.",
    unknown: "Không tải lên được tệp. Chọn lại tệp để thử lại.",
  },
  /** Lỗi kiểm ở FE trước khi gửi — cùng điều kiện BE kiểm (BR-28). */
  startRequired: "Chọn ngày giao chậm nhất",
  endRequired: "Chọn ngày kết thúc cửa sổ mới",
  endBeforeStart: "Ngày kết thúc không được trước ngày bắt đầu",
  startInPast: "Ngày giao chậm nhất không được ở quá khứ",
  reasonRequired: "Chọn mã lý do",
  noteRequired: "Ghi chú là bắt buộc",
  noteTooLong: "Ghi chú tối đa 1000 ký tự",
  evidenceRequired: "Chọn tin nhắn của khách làm bằng chứng khách đồng ý",
  evidenceFileRequired: "Chọn tệp bằng chứng và chờ tải lên xong",
  evidenceInvalid: "Tin nhắn đã chọn không hợp lệ — chọn lại tin nhắn của khách",
  /** Thứ tự các đợt (BR-28): đợt sau không bắt đầu sớm hơn đợt trước. */
  orderViolation: (seq: number) => `Đợt ${seq} có hạn sớm hơn đợt trước.`,
  previousWindowHint: (range: string) => `Hạn giao hiện hành: ${range}`,
  /** Lý do BE từ chối — câu Việt + mã quy tắc. */
  locked:
    "Đợt này đã có thùng bàn giao nên cửa sổ giao không dời được nữa. Dữ liệu đã được tải lại.",
  lockedRule: "BR-28",
  batchNotFound: "Đợt giao không còn thuộc đơn này. Dữ liệu đã được tải lại.",
  orderClosed:
    "Đơn đã huỷ, đã đóng hoặc đã hoàn tất nên lịch giao không dời được nữa — hoặc tệp bằng chứng đang được gắn ở một yêu cầu khác. Dữ liệu đã được tải lại.",
  /** 415: byte của tệp không đúng loại đã khai báo (BE kiểm lại ở bước gắn tệp). */
  evidenceTypeMismatch: "Nội dung tệp bằng chứng không đúng loại tệp đã chọn. Chọn lại tệp.",
  /** 400 VALIDATION_FAILED: BE dùng một mã cho mọi điều kiện — liệt kê để người dùng tự kiểm. */
  validation:
    "Kiểm tra lại: cửa sổ mới không bắt đầu ở quá khứ và không trước đợt đứng trước (cần thì dời cả các đợt sau); ghi chú bắt buộc; bằng chứng là một tệp đã tải lên đầy đủ hoặc tin nhắn do chính khách gửi trong chat của khách (đơn này hoặc chưa gắn đơn) — chỉ chọn một.",
  validationRule: "BR-28",
} as const;
