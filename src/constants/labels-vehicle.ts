/**
 * Nhãn, thông báo và lỗi của màn Danh mục xe theo kho (docs 09 BR-48, open-questions XR-1; BE `VehicleController`).
 * `UI_LABELS.vehicle` / `TOAST_MESSAGES.vehicle` trỏ về đây.
 */

import { VEHICLE_LIMITS } from "./numbers";

import type { VEHICLE_CHANGE_KINDS, VEHICLE_STATUSES } from "./statuses";

type VehicleStatus = (typeof VEHICLE_STATUSES)[number];
type VehicleChangeKind = (typeof VEHICLE_CHANGE_KINDS)[number];

/** BE `VehicleResponse.status` (XR-1). */
export const VEHICLE_STATUS_LABELS: Record<VehicleStatus, string> = {
  AVAILABLE: "Sẵn sàng",
  MAINTENANCE: "Bảo dưỡng",
  INACTIVE: "Ngừng dùng",
};

/** BE `VehicleChangeResponse.kind` — nhật ký sửa của xe (BR-48). */
export const VEHICLE_CHANGE_KIND_LABELS: Record<VehicleChangeKind, string> = {
  CREATED: "Khai báo",
  UPDATED: "Sửa thông tin",
  STATUS: "Đổi trạng thái",
  TRANSFERRED: "Chuyển kho",
};

export const VEHICLE_UI_LABELS = {
  pageTitle: "Xe của công ty",
  createAria: "Tạo mới xe",
  createTooltip: "Khai báo xe cho một kho",
  createDenied: "Bạn không có quyền khai báo xe.",
  edit: "Sửa",
  transfer: "Chuyển kho",
  history: "Nhật ký",
  toAvailable: "Đưa vào sử dụng",
  toMaintenance: "Chuyển bảo dưỡng",
  toInactive: "Ngừng dùng",
  searchPlaceholder: "Tìm theo biển số",
  summarySearch: "Tìm kiếm chính",
  statusFilter: "Trạng thái",
  warehouseFilter: "Kho",
  allWarehouses: "Mọi kho",
  listCaption: "xe",
  refetching: "Đang tải lại danh sách xe",
  refetchFailed: "Không tải lại được dữ liệu mới nhất — đang hiện bản đã tải trước đó.",
  noReadTitle: "Chưa được cấp quyền xem dữ liệu",
  noReadDescription:
    "Bạn được mở trang nhưng chưa được cấp quyền xem danh mục xe. Liên hệ quản trị để được cấp.",
  forbiddenDescription: "Tài khoản của bạn chưa được cấp quyền xem danh mục xe.",
  loadFailedTitle: "Không tải được danh mục xe",
  empty: {
    noDataTitle: "Chưa có xe",
    noDataDescription: "Khai báo xe đầu tiên cho kho để dùng khi phân xe cho chuyến.",
    noResultsDescription: "Không có xe nào khớp từ khoá hoặc bộ lọc hiện tại.",
  },
  fleet: {
    title: "Kho nào có xe nào",
    description:
      "Số xe theo kho và loại xe; mỗi loại ghi số xe sẵn sàng / tổng số xe. Chỉ xe Sẵn sàng được tính khi lập kế hoạch xếp xe (BR-12). Bấm một kho để lọc bảng.",
    toggleShow: "Xem số xe theo kho",
    toggleHide: "Ẩn số xe theo kho",
    empty: "Chưa có xe nào.",
    loadFailed: "Không tải được số xe theo kho.",
    available: "Sẵn sàng",
    maintenance: "Bảo dưỡng",
    inactive: "Ngừng dùng",
  },
  filter: {
    warehouseSearch: "Tìm kho…",
    typeSearch: "Tìm loại xe…",
    empty: "Không có lựa chọn",
    loading: "Đang tải…",
    typeChip: "Loại xe",
  },
  column: {
    plate: "Biển số",
    vehicleType: "Loại xe",
    warehouse: "Kho",
    status: "Trạng thái",
    note: "Ghi chú",
    updatedAt: "Cập nhật",
    actions: "Thao tác",
  },
  field: {
    plate: "Biển số",
    vehicleTypeId: "Loại xe",
    warehouseId: "Kho trực thuộc",
    status: "Trạng thái",
    note: "Ghi chú",
    toWarehouseId: "Chuyển tới kho",
    reason: "Lý do chuyển",
  },
  form: {
    createTitle: "Khai báo xe",
    editTitle: "Sửa xe",
    plateHint: "Ghi như trên xe, ví dụ 29C-123.45. Biển số không được trùng (so trên chữ và số).",
    typeHint: "Chỉ xe tải hoặc bán tải đang dùng; container không phải xe của công ty.",
    warehouseLocked: "Muốn đổi kho, dùng thao tác Chuyển kho.",
    submitCreate: "Khai báo xe",
    submitEdit: "Lưu",
    typePlaceholder: "Chọn loại xe",
    warehousePlaceholder: "Chọn kho",
  },
  transferForm: {
    title: "Chuyển xe sang kho khác",
    description:
      "Xe thuộc kho mới ngay sau khi lưu và giữ nguyên trạng thái. Quản lý kho mới được báo. Tài xế không đi theo xe.",
    submit: "Chuyển kho",
    from: "Đang thuộc kho",
  },
  confirm: {
    AVAILABLE: {
      title: "Đưa xe vào sử dụng?",
      description: "Xe sẽ được tính là sẵn có khi lập kế hoạch xếp xe của kho.",
    },
    MAINTENANCE: {
      title: "Chuyển xe sang bảo dưỡng?",
      description: "Xe không được tính khi lập kế hoạch xếp xe cho tới khi đưa vào sử dụng lại.",
    },
    INACTIVE: {
      title: "Ngừng dùng xe?",
      description: "Xe không còn được dùng cho chuyến nào. Có thể đưa vào sử dụng lại sau.",
    },
  },
  historyDialog: {
    title: "Nhật ký xe",
    empty: "Chưa có thay đổi nào.",
    when: "Thời điểm",
    kind: "Thay đổi",
    by: "Người thực hiện",
    detail: "Chi tiết",
    fromTo: (from: string, to: string) => `Từ kho ${from} sang ${to}`,
    reason: "Lý do",
  },
} as const;

/** Lỗi form (client) — phản chiếu `VehicleRequest` / `VehicleTransferRequest` của BE. */
export const VEHICLE_FIELD_MESSAGES = {
  plateRequired: "Nhập biển số",
  plateShape: `Biển số ${VEHICLE_LIMITS.plateMin}–${VEHICLE_LIMITS.plateMax} ký tự: chữ, số, dấu cách, dấu chấm hoặc gạch ngang`,
  plateKeyLength: `Biển số cần ${VEHICLE_LIMITS.plateKeyMin}–${VEHICLE_LIMITS.plateKeyMax} chữ và số`,
  typeRequired: "Chọn loại xe",
  warehouseRequired: "Chọn kho",
  noteTooLong: `Ghi chú tối đa ${VEHICLE_LIMITS.textMax} ký tự`,
  reasonRequired: "Nhập lý do chuyển kho",
  reasonTooLong: `Lý do tối đa ${VEHICLE_LIMITS.textMax} ký tự`,
  sameWarehouse: "Xe đã thuộc kho này — chọn kho khác",
} as const;

/** Mã lỗi BE (`ErrorCode` + mã lỗi từng ô) → câu tiếng Việt. */
export const VEHICLE_ERROR_MESSAGES: Record<string, string> = {
  VEHICLE_NOT_FOUND: "Không tìm thấy xe — có thể xe đã chuyển sang kho bạn không quản lý.",
  VEHICLE_PLATE_TAKEN: "Biển số này đã được khai báo cho một xe khác.",
  VEHICLE_TYPE_INACTIVE: "Loại xe này đã ngừng dùng — chọn loại khác.",
  VEHICLE_TYPE_NOT_FOUND: "Không tìm thấy loại xe.",
  VEHICLE_TYPE_NOT_FOR_FLEET: "Container không phải xe của công ty — chọn xe tải hoặc bán tải.",
  VEHICLE_WAREHOUSE_INACTIVE: "Kho này đang không hoạt động.",
  VEHICLE_WAREHOUSE_BY_TRANSFER: "Muốn đổi kho của xe, hãy dùng thao tác Chuyển kho.",
  VEHICLE_TRANSFER_SAME_WAREHOUSE: "Xe đã thuộc kho này.",
  // Docs 09 BR-49 (XR-2): xe đang ở chuyến Đã phân xe / Đã bàn giao chưa về kho; có mã chuyến thì dùng `VEHICLE_ON_TRIP_MESSAGE`
  VEHICLE_ON_TRIP:
    "Xe đang ở một chuyến chưa về kho — bỏ phân xe ở chuyến đó (hoặc chờ xe về kho) rồi thử lại.",
  WAREHOUSE_NOT_FOUND: "Không tìm thấy kho.",
  OUT_OF_DATA_SCOPE: "Bạn chỉ khai báo được xe cho kho mình quản lý.",
  OPTIMISTIC_LOCK: "Người khác vừa sửa xe này — đã tải lại, hãy thử lại.",
  VALIDATION_FAILED: "Thông tin chưa hợp lệ",
  FORBIDDEN: "Bạn không có quyền thực hiện thao tác này.",
  generic: "Không lưu được — thử lại sau.",
};

/** `VEHICLE_ON_TRIP` có mã chuyến (`details.loadCode`): nêu chuyến đang giữ xe. */
export const VEHICLE_ON_TRIP_MESSAGE = (loadCode: string) =>
  `Xe đang ở chuyến ${loadCode} chưa về kho — bỏ phân xe ở chuyến đó (hoặc chờ xe về kho) rồi thử lại.`;

export const VEHICLE_TOAST_MESSAGES = {
  created: "Đã khai báo xe",
  updated: "Đã lưu thông tin xe",
  statusChanged: "Đã đổi trạng thái xe",
  transferred: "Đã chuyển xe sang kho mới",
} as const;
