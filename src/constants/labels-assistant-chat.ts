/**
 * Chữ của khung chat trợ lý (FE-6, kế hoạch v2 §4): nút nổi, drawer, hội thoại, câu trả lời, phản hồi, "Lỗi gần đây".
 * File riêng của phần chat để các PR song song không sửa chung `labels-assistant.ts`.
 */

export const ASSISTANT_CHAT_LABELS = {
  launcher: "Mở trợ lý",
  drawerTitle: "Trợ lý",
  drawerSubtitle: "Hỏi về đơn, tồn kho, công nợ trong phạm vi quyền của bạn",
  quota: (asked: number, limit: number) => `Đã hỏi ${asked} / ${limit} lượt hôm nay`,
  newConversation: "Hội thoại mới",
  backToList: "Danh sách hội thoại",
  conversations: "Hội thoại của bạn",
  untitled: "Hội thoại chưa đặt tên",
  messageCount: (count: number) => `${count} tin`,
  noConversations: "Chưa có hội thoại nào",
  noConversationsHint: "Gõ câu hỏi bên dưới để bắt đầu.",
  emptyThread: "Chưa có câu hỏi nào trong hội thoại này",
  pageOf: (page: number, total: number) => `Trang ${page} / ${total}`,
  prevPage: "Trang trước",
  nextPage: "Trang sau",
  loadFailed: "Không tải được dữ liệu của trợ lý.",
  retry: "Thử lại",
  today: "Hôm nay",
  todayEmpty: "Chưa có việc nào cần chú ý hôm nay",
  you: "Bạn",
  assistant: "Trợ lý",
  composer: {
    label: "Câu hỏi cho trợ lý",
    placeholder: "Hỏi trợ lý… (Enter để gửi, Shift+Enter xuống dòng)",
    send: "Gửi",
    sending: "Đang gửi…",
    tooLong: "Câu hỏi tối đa 4000 ký tự",
    counter: (length: number, max: number) => `${length} / ${max}`,
    readOnly: "Bạn chỉ có quyền xem hội thoại, không gửi được câu hỏi.",
  },
  thinking: "Trợ lý đang trả lời…",
  lookingUp: (tool: string) => `Đang tra ${tool}…`,
  dailyLimitCount: (asked: number, limit: number) => `Đã dùng ${asked} / ${limit} lượt.`,
  answer: {
    cutShort: "Câu trả lời bị cắt vì quá dài, có thể chưa đủ. Hỏi hẹp hơn để xem phần còn lại.",
    instructionLike:
      "Dữ liệu tra được có ghi chú giống lời ra lệnh cho trợ lý. Câu trả lời có thể dựa vào ghi chú đó — mở màn của chứng từ để đọc ghi chú.",
    unverified:
      "Phần tô nền: mã / số trợ lý viết mà không thấy trong dữ liệu đã tra. Kiểm lại trước khi dùng.",
    citations: "Nguồn quy tắc",
    suggestions: "Hỏi tiếp",
    tableRows: (shown: number, total: number) => `Hiện ${shown} / ${total} dòng`,
    tools: "Đã tra",
  },
  feedback: {
    up: "Câu trả lời hữu ích",
    down: "Câu trả lời chưa đúng",
    dialogTitle: "Góp ý cho câu trả lời",
    dialogDescription: "Câu trả lời sai hoặc thiếu ở đâu? Góp ý giúp quản trị sửa trợ lý.",
    comment: "Góp ý (không bắt buộc)",
    tooLong: "Góp ý tối đa 500 ký tự",
    submit: "Gửi đánh giá",
    saved: "Đã ghi nhận đánh giá",
  },
  recentErrors: {
    title: "Lỗi gần đây",
    empty: "Chưa gặp lỗi nào trong phiên này",
    why: "Vì sao?",
    rules: "Quy tắc liên quan",
    nextSteps: "Nên làm gì",
    none: "Chưa có giải thích cho lỗi này",
  },
} as const;

/**
 * Tên công cụ tra của trợ lý (BE `internal/service/*Tool.java`, tên = tên lớp bỏ `Tool`, chữ đầu thường) → cụm động từ
 * cho dòng "Đang tra …" và tiêu đề bảng. Tên lạ → `ASSISTANT_TOOL_FALLBACK`.
 */
export const ASSISTANT_TOOL_LABELS: Readonly<Record<string, string>> = {
  findEInvoices: "hoá đơn điện tử",
  findFulfillmentTasks: "việc lấy / đóng hàng",
  findGoodsReceipts: "phiếu nhận hàng",
  findOrder: "đơn hàng",
  findOrders: "danh sách đơn hàng",
  findPendingAdjustments: "phiếu điều chỉnh chờ duyệt",
  findProductionOrders: "lệnh sản xuất",
  findShipments: "vận đơn",
  // BE `GetCustomerPriceTool` (B2.4): no customer price any more — the standard price behind the SKU, a reference only
  getCustomerPrice: "giá tham khảo của SKU",
  getOrderPicking: "tiến độ lấy hàng của đơn",
  getSalesSummary: "doanh số",
  getStockLevels: "tồn kho",
  getStockLots: "tồn kho theo lô",
  investigateCarton: "lịch sử thùng",
  lookupScan: "mã quét",
  searchCatalog: "danh mục sản phẩm",
  searchKnowledge: "quy tắc nghiệp vụ",
  traceLot: "truy xuất lô",
};
export const ASSISTANT_TOOL_FALLBACK = "Đang tra dữ liệu…";

/** Phần của thẻ "Hôm nay" / hàng việc (`WORK_QUEUE_SECTION_KEYS`, BE `TodayCard`, `WorkQueue`). */
export const ASSISTANT_SECTION_LABELS: Readonly<Record<string, string>> = {
  heldOrders: "Đơn đang bị giữ",
  awaitingPayment: "Đơn chờ thanh toán",
  awaitingStock: "Đơn chờ hàng",
  batchesDueToday: "Đợt giao tới hạn hôm nay",
  receiptsToPutAway: "Phiếu nhận chờ cất hàng",
  pendingAdjustments: "Phiếu điều chỉnh chờ duyệt",
  bankTransactionsToReview: "Giao dịch ngân hàng cần xem",
  overdueInstallments: "Đợt thanh toán quá hạn",
  creditReviewsPending: "Hồ sơ tín dụng chờ duyệt",
  quotesAwaitingPriceApproval: "Báo giá chờ duyệt giá",
  productionOrdersLate: "Lệnh sản xuất trễ",
  einvoicesToIssue: "Hoá đơn điện tử cần phát hành",
};

/**
 * Cột của bảng dữ liệu tra được (tên trường trong kết quả của công cụ). Trường không có ở đây → `humanizeKey` (tách
 * camelCase / dấu chấm thành chữ thường), không bao giờ hiện nguyên tên trường.
 */
export const ASSISTANT_COLUMN_LABELS: Readonly<Record<string, string>> = {
  orderNumber: "Mã đơn",
  placedAt: "Ngày đặt",
  total: "Tổng tiền",
  currency: "Tiền tệ",
  status: "Trạng thái",
  "hold.reason": "Lý do giữ",
  "hold.note": "Ghi chú giữ",
  "hold.statusBeforeHold": "Trạng thái trước khi giữ",
  receiptNumber: "Số phiếu nhận",
  productionOrderCode: "Mã lệnh sản xuất",
  producerName: "Nhà sản xuất",
  warehouseCode: "Kho",
  receivedAt: "Ngày nhận",
  confirmedAt: "Ngày xác nhận",
  sku: "SKU",
  name: "Tên",
  onHand: "Tồn thực tế",
  available: "Khả dụng",
  reserved: "Đã giữ",
  lotNumber: "Số lô",
  locationCode: "Vị trí",
  quantity: "Số lượng",
  unit: "Đơn vị",
  packingUnit: "Quy cách",
  unitsPerPacking: "Số đơn vị / quy cách",
  customerName: "Khách hàng",
  lpn: "Mã thùng",
  expiresAt: "Hạn dùng",
  dueDate: "Ngày tới hạn",
  amount: "Số tiền",
};
