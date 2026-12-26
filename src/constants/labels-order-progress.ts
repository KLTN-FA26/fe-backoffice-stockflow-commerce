/**
 * "Tiến độ đơn của khách" — `/admin/order-progress` (HOP-DONG-API-1 §E6, BE `GET /production-progress` §C-G G-1). Màn của
 * Sale: đợt giao nào đang chờ hàng, chờ khách duyệt mẫu hay có nguy cơ trễ — không có thông tin nội bộ của xưởng (tên đơn
 * vị sản xuất, phiếu, sức chứa — QUYET-DINH B6).
 */

/** BE `view` (thứ tự tab trên màn). `ALL` là mặc định của BE — URL không có `view` = Tất cả. */
export const ORDER_PROGRESS_VIEWS = ["ALL", "WAITING_STOCK", "AWAITING_SAMPLE", "AT_RISK"] as const;
export type OrderProgressView = (typeof ORDER_PROGRESS_VIEWS)[number];
export const ORDER_PROGRESS_DEFAULT_VIEW: OrderProgressView = "ALL";

/** BE `LatestSampleRound.state`: chờ khách, khách duyệt, khách yêu cầu in lại. */
export const SAMPLE_ROUND_STATES = ["WAITING", "APPROVED", "REPRINT_REQUESTED"] as const;
export type SampleRoundState = (typeof SAMPLE_ROUND_STATES)[number];

/** Cột của bảng (khoá cho ẩn hiện cột). */
export const ORDER_PROGRESS_COLUMNS = {
  CUSTOMER: "customer",
  ORDER: "order",
  BATCH: "batch",
  BATCH_STATE: "batchState",
  WAREHOUSE: "warehouse",
  LINES: "lines",
  PRODUCTION: "production",
  SAMPLE: "sample",
  ALERTS: "alerts",
  OWNER: "owner",
} as const;

export const ORDER_PROGRESS_LABELS = {
  pageTitle: "Tiến độ đơn của khách",
  tabsLabel: "Nhóm đợt giao",
  views: {
    ALL: "Tất cả",
    WAITING_STOCK: "Đang chờ hàng",
    AWAITING_SAMPLE: "Chờ khách duyệt mẫu",
    AT_RISK: "Có nguy cơ trễ",
  } satisfies Record<OrderProgressView, string>,
  columns: {
    customer: "Khách hàng",
    order: "Đơn bán",
    batch: "Đợt & cửa sổ giao",
    batchState: "Trạng thái đợt",
    warehouse: "Kho xuất",
    lines: "SKU · thùng đã giữ / cần",
    production: "Đơn sản xuất",
    sample: "Vòng mẫu",
    alerts: "Cảnh báo",
    owner: "Sale phụ trách",
    actions: "Thao tác",
  },
  batch: (seq: number) => `Đợt ${seq}`,
  windowUnknown: "Chưa có cửa sổ giao",
  late: "Trễ",
  noWarehouse: "Chưa chọn kho xuất",
  lineHeld: (sku: string, held: number, cartons: number) =>
    `${sku}: ${held.toLocaleString("vi-VN")}/${cartons.toLocaleString("vi-VN")} thùng`,
  noProduction: "Không cần sản xuất",
  expectedUnknown: "Chưa có ngày dự kiến",
  /** Ngăn chi tiết của đợt. */
  detail: {
    title: (orderNumber: string, seq: number) => `${orderNumber} · đợt ${seq}`,
    status: "Trạng thái",
    needBy: "Ngày cần hàng",
    expected: "Dự kiến xong",
    received: "Đã nhận",
    receivedOf: (received: number, cartons: number) =>
      `${received.toLocaleString("vi-VN")}/${cartons.toLocaleString("vi-VN")} thùng`,
  },
  sampleRound: (roundNo: number) => `Vòng ${roundNo} chờ khách duyệt`,
  sampleCounted: (counted: number, free: number) => `Đã tính ${counted}/${free} vòng miễn phí`,
  sampleExceeded: "Vượt số vòng miễn phí",
  noSample: "—",
  /** Vòng mẫu mới nhất (đang chờ hoặc đã trả lời) — ngăn xem ảnh mẫu và ghi chú của khách. */
  latestRound: (roundNo: number, state: string) => `Vòng ${roundNo} · ${state}`,
  sampleStates: {
    WAITING: "Chờ khách duyệt",
    APPROVED: "Khách đã duyệt",
    REPRINT_REQUESTED: "Khách yêu cầu in lại",
    UNKNOWN: "Không rõ kết quả",
  } satisfies Record<SampleRoundState | "UNKNOWN", string>,
  sample: {
    subtitle: (roundNo: number) => `Mẫu in, vòng ${roundNo}`,
    state: "Kết quả",
    openedAt: "Mở vòng lúc",
    physicalSentOn: "Gửi mẫu vật ngày",
    answeredAt: "Khách trả lời lúc",
    notAnswered: "Khách chưa trả lời",
    customerNote: "Ghi chú của khách",
    noCustomerNote: "Khách không ghi chú.",
    media: "Ảnh / video mẫu",
    mediaEmpty: "Vòng này chưa có ảnh hay video.",
    mediaLoading: (fileName: string) => `Đang tải ảnh ${fileName}`,
    mediaFailed: "Không lấy được link xem ảnh.",
    retry: "Thử lại",
    openVideo: (fileName: string) => `Mở video ${fileName}`,
    openPhoto: (fileName: string) => `Mở ảnh lớn ${fileName}`,
    mediaNoPermission:
      "Cần quyền xem Đơn sản xuất để mở ảnh mẫu. Tên tệp vẫn hiện để trao đổi với khách.",
  },
  noOwner: "Chưa có Sale phụ trách",
  actions: {
    menu: (orderNumber: string, seq: number) => `Thao tác với ${orderNumber} đợt ${seq}`,
    openChat: "Mở chat",
    openOrder: "Mở đơn",
    viewDetail: "Xem chi tiết",
    viewSample: "Xem mẫu in",
  },
  noun: "đợt giao",
  caption: (rows: number, orders: number) => `${rows} đợt giao · ${orders} đơn`,
  empty: {
    title: "Không có đơn nào đang chờ",
    description: "Đơn đang chờ hàng, chờ khách duyệt mẫu hoặc có nguy cơ trễ sẽ hiện ở đây.",
  },
  filters: {
    customer: "Khách hàng",
    customerPicked: "Đang lọc một khách",
    order: "Đơn bán",
    orderPlaceholder: "Tìm theo số đơn…",
    orderPicked: "Đang lọc một đơn",
    view: "Nhóm",
  },
  errorCopy: {
    pageTitle: "Tiến độ đơn của khách",
    notFoundTitle: "Chưa có tiến độ đơn",
    notFoundDescription: "Máy chủ chưa cung cấp tiến độ đơn của khách.",
    forbiddenDescription: "Bạn không có quyền xem tiến độ đơn của khách.",
    noReadDescription: "Bạn không có quyền xem tiến độ đơn của khách.",
  },
  notFound: {
    title: "Không tìm thấy trang",
    description: "Trang tiến độ đơn không tồn tại hoặc đã được chuyển.",
  },
} as const;
