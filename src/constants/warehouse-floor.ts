/**
 * Tổng quan sàn kho (FE #364, BE PR #544 — `GET /reports/warehouse-floor`). Màn đầu tiên của nhân viên kho: việc của
 * tôi, việc chung của kho, đơn sản xuất sắp về, ca của tôi hôm nay. BE trả dữ kiện (id, mã, số, enum) — nhãn tiếng Việt
 * và câu chữ ghép ở FE.
 */

export const WAREHOUSE_FLOOR_API = "/reports/warehouse-floor" as const;

/** Resource `reporting-warehouse-floor` (BE PR #544). UI-only — BE kiểm lại quyền và kho được gán. */
export const WAREHOUSE_FLOOR_PERMISSIONS = {
  viewPage: "reporting-warehouse-floor:VIEW_PAGE",
  read: "reporting-warehouse-floor:READ",
} as const;

export const WAREHOUSE_FLOOR_LIMITS = {
  /** Số dòng mỗi thẻ chung (`rows` 1..20, BE mặc định 5); thẻ "của tôi" luôn tối đa 20. */
  rows: 5,
  /** Issue #364: polling 60 giây khi tab đang mở (không dưới 30 giây) + refetch khi quay lại tab. */
  pollMs: 60_000,
} as const;

/** Thẻ danh sách — khoá trùng tên trường trong response và trong `failedSections`. */
export const FLOOR_SECTION_KEYS = [
  "myPickTasks",
  "myCycleCounts",
  "putawayWaiting",
  "packingQueue",
  "putBacks",
  "receiptsInProgress",
  "loadsToLoad",
  "incomingProduction",
] as const;

export const FLOOR_SEVERITY = { info: "INFO", warn: "WARN", critical: "CRITICAL" } as const;

const SHIFT_LABELS = {
  received: "Đã nhận",
  returned: "Hàng hoàn",
  putAway: "Đã cất",
  picked: "Đã lấy",
  checked: "Đã quét LPN",
  labeled: "Đã kiểm",
  putBack: "Đã cất lại",
  counted: "Đã kiểm kê",
} as const;

export const FLOOR_SHIFT_KEYS = Object.keys(SHIFT_LABELS) as (keyof typeof SHIFT_LABELS)[];

/** Nhãn enum BE; mã lạ (BE thêm giá trị mới) hiện nguyên văn qua `floorEnumLabel`. */
const ENUM_LABELS: Readonly<Record<string, string>> = {
  PENDING: "Chờ làm",
  PICKING: "Đang lấy",
  LOADING: "Đang xếp xe",
  IN_PROGRESS: "Đang làm",
  PLANNED: "Đã lên kế hoạch",
  // Chuyến xe (docs 09 §5.2, XR-2); VEHICLE_BOOKED chỉ còn ở dữ liệu cũ
  ASSIGNED: "Đã phân xe",
  VEHICLE_BOOKED: "Đã đặt xe",
  DRAFT: "Đang đếm",
  IN_PRODUCTION: "Đang sản xuất",
  ON_HOLD: "Đơn tạm giữ",
  RECEIPT: "Hàng nhập",
  QUARANTINE_RELEASE: "Thả từ khu cách ly",
  CARRIER_RETURN: "Hàng hoàn chờ giao lại",
  PRODUCTION: "Nhập từ sản xuất",
  RETURN: "Hàng hoàn",
  LATE: "Trễ hạn cần",
  PRODUCER_OVERDUE: "Nhà sản xuất trễ",
  AT_RISK: "Có nguy cơ trễ",
  DUE_SOON: "Sắp đến hạn",
};

export function floorEnumLabel(code: string): string {
  return ENUM_LABELS[code] ?? code;
}

export const WAREHOUSE_FLOOR_LABELS = {
  title: "Tổng quan sàn kho",
  warehouse: "Kho",
  chooseWarehouse: "Chọn kho",
  noWarehouse: "Bạn chưa được gán kho nào — liên hệ quản lý kho.",
  businessDate: (date: string) => `Ngày làm việc ${date}`,
  updatedAt: (time: string) => `Cập nhật ${time}`,
  refresh: "Tải lại",
  loadError: "Không tải được tổng quan sàn kho.",
  stale: "Không cập nhật được — số liệu đang hiện có thể đã cũ. Bấm Tải lại để thử lại.",
  retry: "Thử lại",
  sectionFailed: "Không tải được",
  empty: "Không có việc",
  viewAll: "Xem tất cả",
  more: (n: number) => `+${n} việc nữa`,
  groups: {
    mine: "Việc của tôi",
    warehouse: "Việc chung của kho",
    incoming: "Sắp đến",
    shift: "Ca của tôi hôm nay",
  },
  shiftUnit: "thùng",
  shift: SHIFT_LABELS,
  sections: {
    myPickTasks: "Lấy hàng được giao",
    myCycleCounts: "Kiểm kê được giao",
    putawayWaiting: "Chờ cất",
    packingQueue: "Chờ kiểm thùng",
    putBacks: "Chờ cất lại",
    receiptsInProgress: "Phiếu nhập đang đếm",
    loadsToLoad: "Xe cần xếp",
    incomingProduction: "Đơn sản xuất sắp về kho",
  },
  trip: {
    title: "Lượt cất đang dở",
    loading: "Đang chất hàng lên xe đẩy",
    nextStop: (seq: number, code: string) => `Điểm dừng ${seq}: ${code}`,
    progress: (placed: number, total: number, onCart: number) =>
      `Đã cất ${placed}/${total} thùng · ${onCart} trên xe`,
  },
  packing: {
    title: "Phiên kiểm thùng đang dở",
    progress: (checked: number, labeled: number, total: number) =>
      `Đã quét ${checked}/${total} · đã kiểm ${labeled}`,
    byOther: (name: string) => `${name} đang kiểm`,
  },
  resume: "Tiếp tục",
  pick: {
    progress: (picked: number, total: number) => `${picked}/${total} thùng`,
    short: (n: number) => `${n} báo thiếu`,
    batch: (seq: number) => `Đợt ${seq}`,
    window: (start: string, end: string) => `Giao ${start} – ${end}`,
    /** Giao chậm nhất ngày X (kế hoạch 2 §B): hai ngày của cửa sổ trùng nhau. */
    deadline: (day: string) => `Giao chậm nhất ${day}`,
    onHold: (reason: string) => `Đơn đang tạm giữ: ${reason}`,
    staging: (code: string) => `Về khu chờ xuất ${code}`,
  },
  due: { today: "Đến hạn", late: "Trễ" },
  count: {
    blind: "Kiểm mù",
    planned: (date: string) => `Kế hoạch ${date}`,
    progress: (counted: number, total: number) => `Đã đếm ${counted}/${total} thùng`,
  },
  putaway: { units: (n: string) => `${n} đơn vị` },
  putBack: { toQuarantine: "Mang vào khu cách ly" },
  load: { meta: (shipments: number, cartons: number) => `${shipments} vận đơn · ${cartons} thùng` },
  production: {
    needBy: (date: string) => `Cần ngày ${date}`,
    promised: (date: string) => `Nhà sản xuất hẹn xong ${date}`,
    daysLate: (n: number) => `trễ ${n} ngày`,
    received: (received: number, total: number) => `Đã nhận ${received}/${total} thùng`,
  },
  cartons: (n: number) => `${n} thùng`,
  next: {
    title: "Việc tiếp theo",
    trip: "Đang cất hàng",
    packing: "Đang kiểm thùng",
    pick: "Lấy hàng",
    goTo: "Đến vị trí",
    lpns: "Thùng cần cất ở điểm này",
    resumeTrip: "Tiếp tục cất",
    resumePacking: "Tiếp tục kiểm",
    openPick: "Mở nhiệm vụ",
    idle: "Bạn không có việc đang dở",
    idleHint: "Chọn một việc trong hàng đợi của kho bên dưới để bắt đầu.",
    ring: (done: number, total: number) => `${done} trên ${total} thùng`,
  },
  shiftTotal: "thùng đã xử lý hôm nay",
  shiftEmpty: "Chưa có thùng nào trong ca — số liệu hiện ở đây khi bạn bắt đầu làm.",
  shiftChart: "Số thùng theo loại việc trong ca",
  queues: {
    title: "Hàng đợi của kho",
    pick: "Chọn hàng đợi để xem việc",
  },
  progressLegend: { picked: "Đã lấy", short: "Báo thiếu", open: "Còn lại" },
} as const;
