/**
 * Luồng đơn sau hợp đồng (soát luồng 03/12/2026, L1–L11): ai làm bước kế tiếp của đơn (Sale chọn kho xuất → Điều phối
 * lập đơn sản xuất → Kho xuất kho), kho có xuất kho được lúc này không (BE `releaseReadiness`), thanh tiến trình theo
 * trạng thái thật và bảng dòng hàng của trang đơn.
 */

/**
 * BE `OrderResponse.releaseReadiness.reason` (BE-API L2): chính các mã lỗi của lệnh xuất kho, cộng bốn mã chỉ dùng cho màn
 * này. Mã lạ giữ nguyên chuỗi, hiện câu chung.
 */
export const RELEASE_READINESS_REASONS = [
  "ORDER_NOT_CONFIRMED",
  "ORDER_ON_HOLD",
  "ORDER_STATUS_NOT_RELEASABLE",
  "NO_SHIPPING_WAREHOUSE",
  "ORDER_STOCK_NOT_HELD",
  "DELIVERY_BATCH_NOT_NEXT",
  "DELIVERY_BATCH_ALL_RELEASED",
  "DELIVERY_FAILURE_DECISION_PENDING",
  "DELIVERY_FAILURE_REDELIVERY_IN_FLIGHT",
  "DELIVERY_FAILURE_BATCH_IN_FLIGHT",
  "ORDER_PRINT_GOODS_NOT_RECEIVED",
] as const;
export type ReleaseReadinessReason = (typeof RELEASE_READINESS_REASONS)[number];

/** "Đợt N" / "Đơn" (đơn không có lịch giao, `kind` ORDER) — dùng chung cho câu giữ hàng và nút. */
const scope = (seq: number | null) => (seq === null ? "Đơn" : `Đợt ${seq}`);

export const ORDER_RELEASE_READINESS_LABELS = {
  /** Câu ngắn vì sao chưa xuất kho được (tooltip nút + dải việc tiếp theo). */
  reasons: {
    ORDER_NOT_CONFIRMED: "Đơn chưa xác nhận: chờ ký hợp đồng và thu đợt khi ký.",
    ORDER_ON_HOLD: "Đơn đang tạm giữ.",
    ORDER_STATUS_NOT_RELEASABLE: "Đơn không còn ở bước xuất kho.",
    NO_SHIPPING_WAREHOUSE: "Chưa chọn kho xuất.",
    DELIVERY_BATCH_NOT_NEXT: "Đợt trước còn hàng chưa bàn giao.",
    DELIVERY_BATCH_ALL_RELEASED: "Mọi đợt giao của đơn đã xuất kho.",
    DELIVERY_FAILURE_DECISION_PENDING: "Có lô hàng hoàn chờ Sale quyết định.",
    DELIVERY_FAILURE_REDELIVERY_IN_FLIGHT: "Hàng giao lại đang trên đường.",
    DELIVERY_FAILURE_BATCH_IN_FLIGHT: "Một đợt của đơn đang trên đường giao.",
    ORDER_PRINT_GOODS_NOT_RECEIVED: "Hàng in của đơn chưa nhập kho.",
  } as Readonly<Record<string, string>>,
  /** ORDER_STOCK_NOT_HELD: "Đợt 1 mới giữ 0/20 thùng." */
  stockNotHeld: (seq: number | null, held: number | null, needed: number | null) =>
    held === null || needed === null
      ? `${scope(seq)} chưa giữ đủ thùng.`
      : `${scope(seq)} mới giữ ${held}/${needed} thùng.`,
  fallback: "Lúc này chưa xuất kho được.",
  button: (seq: number | null) => (seq === null ? "Xuất kho" : `Xuất kho đợt ${seq}`),
  /** Ô đợt giao của hộp thoại: đợt khác đợt được xuất lúc này bị khoá. */
  batchLocked: "chưa tới lượt",
} as const;

/** Vai trò làm bước kế tiếp — nói "ai làm" trên dải việc tiếp theo. */
export const ORDER_NEXT_STEP_ACTORS = {
  sales: "Sale",
  customer: "Khách hàng",
  salesManager: "Quản lý kinh doanh",
  accountant: "Kế toán",
  coordinator: "Điều phối",
  warehouse: "Kho",
} as const;
export type OrderNextStepActor = keyof typeof ORDER_NEXT_STEP_ACTORS;

/**
 * Dải "Việc tiếp theo" của trang đơn (L3, GIAO-DIEN §4.2): một dải duy nhất, câu theo người xem — người làm được thấy việc
 * + nút, người khác thấy đang chờ ai.
 */
export const ORDER_NEXT_STEP_STRIP_LABELS = {
  title: "Việc tiếp theo",
  contract: {
    waitingSignature: "Ký hợp đồng đã gửi",
    companySignature: "Ký thay công ty",
    Draft: "Lập hợp đồng",
    /** Soát luồng VPS 03/12 lỗi 4: đơn nháp đã có hợp đồng nháp — việc còn lại là hoàn thiện rồi gửi khách. */
    drafted: "Hoàn thiện và gửi hợp đồng cho khách",
    /** 15 BR-11: hợp đồng nháp đang chờ Kế toán duyệt tín dụng — Sale chưa gửi được. */
    creditReview: "Duyệt tín dụng hợp đồng trước khi gửi khách",
    /** Điều khoản khác chuẩn chưa gửi duyệt: BE chưa cho gửi khách, nên việc của Sale là gửi duyệt. */
    submitTerms: "Gửi duyệt điều khoản khác chuẩn, rồi gửi hợp đồng cho khách",
    /** Điều khoản khác chuẩn: Quản lý kinh doanh duyệt rồi Sale mới gửi được. */
    termsReview: "Duyệt điều khoản hợp đồng trước khi gửi khách",
    "Pending Contract": "Ghi nhận hợp đồng khách đã ký",
    /** Khách chuyển tiền, Kế toán lập phiếu thu thì đơn mới xác nhận. */
    "Pending Payment": "Trả đợt khi ký, Kế toán ghi nhận khi tiền về",
    anchor: "#contract",
  },
  /** Khối đợt thanh toán của tab "Hợp đồng & thanh toán". */
  payment: { anchor: "#payment" },
  /** Việc chờ quyết ở các tab dưới, có thể cùng lúc với bước chính: mỗi việc một dòng dẫn xuống đúng khối. */
  waiting: {
    cancellation: "Trả lời yêu cầu huỷ của khách",
    cancellationAnchor: "#cancellation-request",
    failures: (count: number) =>
      count > 1 ? `Quyết định ${count} ca giao thất bại` : "Quyết định ca giao thất bại",
    failuresAnchor: "#delivery-failures",
    shortfalls: (count: number) =>
      count > 1 ? `Xử lý ${count} thẻ giao thiếu` : "Xử lý thẻ giao thiếu",
    shortfallsAnchor: "#shortfall-cards",
    /** Không đọc được một trong ba việc trên: nói ra, vì "không có dòng nào" sẽ bị hiểu là không còn việc. */
    unread: "Không tải được yêu cầu huỷ, ca giao thất bại hoặc thẻ giao thiếu của đơn.",
  },
  chooseWarehouse: {
    doing: "Chọn kho xuất để giữ hàng cho đơn.",
    waiting: "Chờ Điều phối chọn kho xuất.",
  },
  drawUp: {
    doing: (seq: number | null, held: number | null, needed: number | null) =>
      `Lập đơn sản xuất cho ${scope(seq).toLocaleLowerCase("vi")}, đã giữ ${held ?? 0}/${needed ?? "?"} thùng.`,
    waiting: (seq: number | null, held: number | null, needed: number | null) =>
      `Chờ Điều phối lập đơn sản xuất. ${ORDER_RELEASE_READINESS_LABELS.stockNotHeld(seq, held, needed)}`,
    button: "Lập đơn sản xuất",
  },
  awaitingStock: (seq: number | null, held: number | null, needed: number | null) =>
    `Chờ hàng sản xuất về. ${ORDER_RELEASE_READINESS_LABELS.stockNotHeld(seq, held, needed)}`,
  /** Quản lý kho xem đơn chưa tới bước của mình. */
  notWarehouseYet: (reason: string) => `Chưa tới bước của kho: ${reason}`,
  release: {
    doing: (seq: number | null, cartons: number | null) =>
      `${scope(seq)} đủ hàng${cartons === null ? "" : ` (${cartons} thùng)`}, xuất kho được.`,
    waiting: (seq: number | null) => `${scope(seq)} đủ hàng, chờ Kho xuất kho.`,
  },
} as const;

/**
 * Thanh tiến trình của đơn (L8, LUONG-VA-LOI §3): các bước theo việc thật, không theo nhãn của trạng thái cũ. "Đã xuất
 * kho" = READY_TO_FULFILL (đã có lệnh xuất kho, không phải "sẵn sàng").
 */
export const ORDER_LIFECYCLE_STEP_LABELS = [
  "Chờ ký hợp đồng",
  "Chờ thanh toán",
  "Đã xác nhận",
  "Chờ hàng / đang sản xuất",
  "Đã xuất kho",
  "Lấy hàng",
  "Kiểm thùng",
  "Đang vận chuyển",
  "Đã giao",
  "Hoàn tất",
] as const;

/**
 * Ghi chú dưới bước của thanh tiến trình: đơn đang giao lại hàng hoàn (WF-05, chốt 03/12/2026) — hàng còn ở khu xuất thì
 * không quay lại lấy hàng mà vào thẳng kiểm thùng.
 */
export const ORDER_LIFECYCLE_NOTE_LABELS = {
  redelivery: "Giao hàng lại",
} as const;

/** Tab của trang đơn (GIAO-DIEN §4.2): 4 tab theo việc, không theo phòng ban. */
export const ORDER_DETAIL_TAB_LABELS = {
  contract: "Hợp đồng & thanh toán",
  delivery: "Giao hàng",
  returns: "Trả hàng & huỷ",
  history: "Lịch sử",
} as const;

/** Tab "Trả hàng & huỷ" trống: chỉ nói về loại yêu cầu mà người xem đọc được, không khẳng định thay loại kia. */
export const ORDER_RETURNS_TAB_EMPTY = {
  both: "Chưa có yêu cầu huỷ đơn hay trả hàng",
  cancellations: "Chưa có yêu cầu huỷ đơn",
  returns: "Chưa có yêu cầu trả hàng",
} as const;

/** Bảng dòng hàng của trang đơn (GIAO-DIEN §4.2). */
export const ORDER_LINE_TABLE_LABELS = {
  title: "Dòng hàng",
  caption: "Dòng hàng của đơn",
  sku: "SKU",
  kind: "Loại",
  cartons: "Thùng",
  units: "Cái",
  price: "Đơn giá",
  perCarton: "/thùng",
  perUnit: "/cái",
  lineTotal: "Thành tiền",
  held: "Đã giữ",
  delivered: "Đã giao",
  production: "Đơn SX",
  noProduction: "Chưa có đơn sản xuất",
  productionOrder: (code: string) => `Đơn sản xuất ${code}`,
  received: (received: number, cartons: number) =>
    `Nhập kho ${received.toLocaleString("vi-VN")}/${cartons.toLocaleString("vi-VN")} thùng`,
  printed: "In theo thiết kế",
  closed: (units: number) => `${units.toLocaleString("vi-VN")} cái không giao`,
  empty: "—",
} as const;

/** Chip lọc của danh sách đơn cho hàng việc Sale "Đơn đã xác nhận, cần chọn kho xuất" (BE-API). */
export const ORDER_LIST_FLOW_FILTER_LABELS = {
  warehouseChip: "Kho xuất",
  awaitingWarehouse: "Đã xác nhận, chưa chọn kho xuất",
  all: "Tất cả",
} as const;

/** Danh sách "Đợt giao đủ hàng, chờ xuất kho" (L7, BE `GET /orders/releasable-batches`). */
export const RELEASABLE_BATCH_LABELS = {
  title: "Đợt giao đủ hàng, chờ xuất kho",
  caption:
    "Đợt giao đã giữ đủ thùng: chờ xuất kho, và các đợt đã xuất kho; đơn vừa thao tác ở trên cùng",
  order: "Đơn",
  customer: "Khách hàng",
  batch: "Đợt",
  window: "Cửa sổ giao",
  warehouse: "Kho xuất",
  cartons: "Thùng",
  state: "Trạng thái",
  wholeOrder: "Cả đơn",
  /** Tên các đợt trong bộ lọc nhanh và cột Trạng thái (BE `state`). */
  stateLabels: { RELEASABLE: "Chờ xuất", RELEASED: "Đã xuất kho" },
  /** Lọc nhanh: mặc định là "Chờ xuất"; bỏ lọc để thấy cả đợt đã xuất kho. */
  filter: { status: "Trạng thái", all: "Tất cả" },
  empty: "Chưa có đợt giao nào đủ hàng",
  emptyReleasable: "Chưa có đợt giao nào đủ hàng chờ xuất kho",
  truncated: (shown: number, total: number) =>
    `Đang hiện ${shown}/${total} đợt, đơn vừa thao tác trước.`,
  failed: "Không tải được danh sách đợt chờ xuất kho.",
} as const;

/**
 * Nút "việc kế tiếp" trên toast của chuỗi WF04 (owner WF04; docs 07 → 08 → 09 §4.2): lấy hàng xong → Kiểm thùng; kiểm thùng
 * xong → lập kế hoạch xếp xe (09 §4.2 bước 1); chốt kế hoạch → các chuyến xe (bước 5); bàn giao xong → lô giao (bước 8).
 */
export const WF04_NEXT_STEP_LABELS = {
  afterPicking: "Kiểm thùng →",
  afterCartonCheck: "Lập kế hoạch xếp xe →",
  afterPlanConfirmed: "Chuyến xe →",
  afterHandover: "Lô giao →",
} as const;
