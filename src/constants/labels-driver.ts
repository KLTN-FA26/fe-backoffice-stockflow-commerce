/**
 * Nhãn, thông báo và lỗi của màn Tài xế — hồ sơ tài xế theo kho (docs 09 §2 actor Tài xế, §3 `DriverProfile`, BR-48;
 * BE `DriverController`). `UI_LABELS.driver` / `TOAST_MESSAGES.driver` trỏ về đây.
 */

import { DRIVER_LIMITS } from "./numbers";

import type { DRIVER_CHANGE_KINDS, DRIVER_LICENSE_CLASSES, DRIVER_STATUSES } from "./statuses";

type DriverStatus = (typeof DRIVER_STATUSES)[number];
type DriverChangeKind = (typeof DRIVER_CHANGE_KINDS)[number];
type LicenseClass = (typeof DRIVER_LICENSE_CLASSES)[number];

/** BE `DriverResponse.status`. */
export const DRIVER_STATUS_LABELS: Record<DriverStatus, string> = {
  ACTIVE: "Đang làm",
  INACTIVE: "Ngưng",
};

/** BE `DriverChangeResponse.kind`. */
export const DRIVER_CHANGE_KIND_LABELS: Record<DriverChangeKind, string> = {
  CREATED: "Gắn hồ sơ",
  UPDATED: "Sửa thông tin",
  STATUS: "Đổi trạng thái",
  TRANSFERRED: "Chuyển kho",
};

/** Hạng GPLX (Luật TTATGTĐB 2024, Điều 57) — mô tả ngắn cho ô chọn. */
export const DRIVER_LICENSE_CLASS_LABELS: Record<LicenseClass, string> = {
  B: "Ô tô đến 8 chỗ, xe tải đến 3,5 tấn",
  C1: "Xe tải 3,5–7,5 tấn",
  C: "Xe tải trên 7,5 tấn",
  D1: "Ô tô 8–16 chỗ",
  D2: "Ô tô 16–29 chỗ",
  D: "Ô tô trên 29 chỗ",
  BE: "Hạng B kéo rơ moóc trên 750 kg",
  C1E: "Hạng C1 kéo rơ moóc trên 750 kg",
  CE: "Hạng C kéo rơ moóc trên 750 kg",
  D1E: "Hạng D1 kéo rơ moóc trên 750 kg",
  D2E: "Hạng D2 kéo rơ moóc trên 750 kg",
  DE: "Hạng D kéo rơ moóc trên 750 kg",
};

export const DRIVER_UI_LABELS = {
  pageTitle: "Tài xế",
  createAria: "Tạo mới hồ sơ tài xế",
  createTooltip: "Gắn hồ sơ tài xế cho một tài khoản Tài xế của kho",
  createDenied: "Bạn không có quyền gắn hồ sơ tài xế.",
  edit: "Sửa",
  transfer: "Chuyển kho",
  history: "Nhật ký",
  toActive: "Cho làm lại",
  toInactive: "Ngưng",
  searchPlaceholder: "Tìm theo tên, tài khoản hoặc điện thoại",
  summarySearch: "Tìm kiếm chính",
  statusFilter: "Trạng thái",
  warehouseFilter: "Kho",
  licenseFilter: "Hạng bằng",
  listCaption: "tài xế",
  refetching: "Đang tải lại danh sách tài xế",
  refetchFailed: "Không tải lại được dữ liệu mới nhất — đang hiện bản đã tải trước đó.",
  noReadTitle: "Chưa được cấp quyền xem dữ liệu",
  noReadDescription:
    "Bạn được mở trang nhưng chưa được cấp quyền xem hồ sơ tài xế. Liên hệ quản trị để được cấp.",
  forbiddenDescription: "Tài khoản của bạn chưa được cấp quyền xem hồ sơ tài xế.",
  loadFailedTitle: "Không tải được danh sách tài xế",
  mismatch: "Lệch kho",
  mismatchHint:
    "Kho của hồ sơ không còn nằm trong các kho System Admin gán cho tài khoản này — không phân vào chuyến được. Chuyển hồ sơ sang kho được gán.",
  userInactive: "Tài khoản bị khoá/ngưng",
  userInactiveHint: "Tài khoản đăng nhập của tài xế đang bị khoá hoặc ngưng ở màn Người dùng.",
  empty: {
    noDataTitle: "Chưa có tài xế",
    noDataDescription: "Gắn hồ sơ cho tài khoản Tài xế của kho để dùng khi phân xe cho chuyến.",
    noResultsDescription: "Không có tài xế nào khớp từ khoá hoặc bộ lọc hiện tại.",
  },
  filter: {
    warehouseSearch: "Tìm kho…",
    licenseSearch: "Tìm hạng bằng…",
    userSearch: "Tìm tên hoặc tài khoản…",
    empty: "Không có lựa chọn",
    loading: "Đang tải…",
  },
  column: {
    name: "Tài xế",
    warehouse: "Kho",
    licenseClass: "Hạng bằng",
    phone: "Điện thoại",
    status: "Trạng thái",
    note: "Ghi chú",
    updatedAt: "Cập nhật",
    actions: "Thao tác",
  },
  field: {
    warehouseId: "Kho",
    userId: "Tài khoản tài xế",
    licenseClass: "Hạng bằng lái",
    phone: "Điện thoại",
    note: "Ghi chú",
    toWarehouseId: "Chuyển tới kho",
    reason: "Lý do chuyển",
    statusReason: "Lý do ngưng",
  },
  form: {
    createTitle: "Gắn hồ sơ tài xế",
    editTitle: "Sửa hồ sơ tài xế",
    submitCreate: "Gắn hồ sơ",
    submitEdit: "Lưu",
    warehousePlaceholder: "Chọn kho",
    userPlaceholder: "Chọn tài khoản",
    userPickWarehouseFirst: "Chọn kho trước",
    userHint: "Tài khoản có vai trò Tài xế, được gán kho này và chưa có hồ sơ.",
    licensePlaceholder: "Chọn hạng bằng",
    phoneHint: "8–15 chữ số, có thể bắt đầu bằng +.",
    noCandidatesTitle: "Kho này chưa có tài khoản Tài xế nào để gắn",
    noCandidates:
      "System Admin cần tạo người dùng có vai trò “Tài xế” và gán kho này ở màn Người dùng trước, sau đó quay lại gắn hồ sơ.",
    openUsers: "Mở màn Người dùng",
    candidatesFailed: "Không tải được danh sách tài khoản Tài xế.",
  },
  transferForm: {
    title: "Chuyển tài xế sang kho khác",
    description:
      "Chỉ chuyển được tới kho mà System Admin đã gán cho tài khoản của tài xế. Hồ sơ thuộc kho mới ngay sau khi lưu; Quản lý kho mới được báo.",
    submit: "Chuyển kho",
    from: "Đang thuộc kho",
    noTargetsTitle: "Tài khoản chưa được gán kho nào khác",
    noTargets:
      "System Admin cần gán kho muốn chuyển tới cho tài khoản của tài xế ở màn Người dùng trước, sau đó quay lại chuyển kho.",
  },
  confirm: {
    ACTIVE: {
      title: "Cho tài xế làm lại?",
      description: "Tài xế sẽ được phân vào chuyến của kho trở lại.",
    },
    INACTIVE: {
      title: "Ngưng tài xế?",
      description: "Tài xế không được phân vào chuyến nào cho tới khi cho làm lại. Nhập lý do.",
    },
  },
  historyDialog: {
    title: "Nhật ký tài xế",
    empty: "Chưa có thay đổi nào.",
    when: "Thời điểm",
    kind: "Thay đổi",
    by: "Người thực hiện",
    detail: "Chi tiết",
    fromTo: (from: string, to: string) => `Từ kho ${from} sang ${to}`,
    reason: "Lý do",
    license: "Hạng",
  },
} as const;

/** Lỗi form (client) — phản chiếu `DriverRequest` / `DriverUpdateRequest` / `DriverTransferRequest` của BE. */
export const DRIVER_FIELD_MESSAGES = {
  warehouseRequired: "Chọn kho",
  userRequired: "Chọn tài khoản tài xế",
  licenseRequired: "Chọn hạng bằng lái",
  phoneRequired: "Nhập số điện thoại",
  phoneShape: `Điện thoại ${DRIVER_LIMITS.phoneDigitsMin}–${DRIVER_LIMITS.phoneDigitsMax} chữ số, có thể bắt đầu bằng +`,
  noteTooLong: `Ghi chú tối đa ${DRIVER_LIMITS.textMax} ký tự`,
  reasonRequired: "Nhập lý do",
  reasonTooLong: `Lý do tối đa ${DRIVER_LIMITS.textMax} ký tự`,
  sameWarehouse: "Tài xế đã thuộc kho này — chọn kho khác",
} as const;

/** Mã lỗi BE (`ErrorCode` + mã lỗi từng ô) → câu tiếng Việt. */
export const DRIVER_ERROR_MESSAGES: Record<string, string> = {
  DRIVER_NOT_FOUND: "Không tìm thấy hồ sơ tài xế — có thể đã chuyển sang kho bạn không quản lý.",
  DRIVER_PROFILE_EXISTS: "Tài khoản này đã có hồ sơ tài xế.",
  DRIVER_USER_NOT_DRIVER:
    "Tài khoản này không còn hoạt động hoặc không có vai trò Tài xế — nhờ System Admin kiểm tra ở màn Người dùng.",
  DRIVER_WAREHOUSE_NOT_ASSIGNED:
    "Kho này chưa được System Admin gán cho tài khoản của tài xế — gán kho ở màn Người dùng trước.",
  DRIVER_TRANSFER_SAME_WAREHOUSE: "Tài xế đã thuộc kho này.",
  // Docs 09 BR-49 (XR-2): tài xế đang ở chuyến Đã phân xe / Đã bàn giao chưa về kho; có mã chuyến thì dùng `DRIVER_ON_TRIP_MESSAGE`
  DRIVER_ON_TRIP:
    "Tài xế đang ở một chuyến chưa về kho — bỏ phân xe ở chuyến đó (hoặc chờ xe về kho) rồi thử lại.",
  WAREHOUSE_NOT_FOUND: "Không tìm thấy kho.",
  OUT_OF_DATA_SCOPE: "Bạn chỉ quản lý được tài xế của kho mình.",
  OPTIMISTIC_LOCK: "Người khác vừa sửa hồ sơ này — đã tải lại, hãy thử lại.",
  VALIDATION_FAILED: "Thông tin chưa hợp lệ",
  FORBIDDEN: "Bạn không có quyền thực hiện thao tác này.",
  generic: "Không lưu được — thử lại sau.",
};

/** `DRIVER_ON_TRIP` có mã chuyến (`details.loadCode`): nêu chuyến đang giữ tài xế. */
export const DRIVER_ON_TRIP_MESSAGE = (loadCode: string) =>
  `Tài xế đang ở chuyến ${loadCode} chưa về kho — bỏ phân xe ở chuyến đó (hoặc chờ xe về kho) rồi thử lại.`;

export const DRIVER_TOAST_MESSAGES = {
  created: "Đã gắn hồ sơ tài xế",
  updated: "Đã lưu hồ sơ tài xế",
  statusChanged: "Đã đổi trạng thái tài xế",
  transferred: "Đã chuyển tài xế sang kho mới",
} as const;
