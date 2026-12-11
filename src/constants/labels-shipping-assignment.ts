/**
 * Nhãn phân xe & tài xế cho chuyến (docs 09 §4.2 bước 6, BR-42, BR-49 — XR-2, chốt 10/12/2026): thẻ "Xe & tài xế", hộp thoại
 * phân xe / đổi xe, bỏ phân xe, lịch sử phân xe, khối "Thông tin đặt xe (cũ)" của chuyến trước XR-2, và lỗi BE của phân xe.
 * Không còn đặt xe, giá, mã vận đơn, nhập vận đơn.
 */

export const SHIPPING_ASSIGNMENT_LABELS = {
  card: {
    title: "Xe & tài xế",
    notAssigned: "Chưa phân xe",
    hintPlanned:
      "Chọn một xe của kho (đúng loại xe của kế hoạch, đang sẵn sàng) và một tài xế đang làm của kho. Xe / tài xế đang ở chuyến khác chưa về kho thì không chọn được.",
    vehiclePlate: "Biển số xe",
    driverName: "Tài xế",
    driverPhone: "Điện thoại tài xế",
    assignedAt: "Phân lúc",
    assignedBy: "Người phân xe",
    note: "Ghi chú phân xe",
    assign: "Phân xe & tài xế",
    reassign: "Đổi xe / tài xế",
    unassign: "Bỏ phân xe",
    history: "Lịch sử phân xe",
    moreActions: "Thao tác khác với phân xe",
    reprintHint: "Đổi xe hoặc tài xế sau khi in bộ chứng từ thì phải in lại bộ chứng từ.",
  },
  dialog: {
    title: "Phân xe & tài xế",
    reassignTitle: "Đổi xe / tài xế",
    description:
      "Chọn xe và tài xế của kho cho chuyến này. Biển số, tên và điện thoại tài xế lấy từ danh mục, không nhập tay.",
    planVehicle: "Xe theo kế hoạch xếp xe",
    planVehicleHint:
      "Chỉ để xem. Muốn đổi loại xe, dùng “Đổi loại xe / chế độ” trong kế hoạch xếp xe.",
    vehicle: "Xe",
    vehiclePlaceholder: "Gõ biển số để tìm",
    driver: "Tài xế",
    driverPlaceholder: "Gõ tên hoặc số điện thoại để tìm",
    note: "Ghi chú",
    busy: (loadCode: string) => `Đang ở chuyến ${loadCode}`,
    busyNoCode: "Đang ở chuyến khác",
    licenseClass: (value: string) => `Bằng ${value}`,
    noVehicles: "Kho chưa có xe sẵn sàng đúng loại xe của kế hoạch.",
    noDrivers: "Kho chưa có tài xế đang làm.",
    noMatch: "Không có kết quả",
    loadFailed: "Không tải được danh sách xe và tài xế.",
    retry: "Thử lại",
    loading: "Đang tải danh sách xe và tài xế…",
    unchanged: "Xe và tài xế vẫn như hiện tại — chọn xe hoặc tài xế khác.",
    submit: "Lưu phân xe",
  },
  unassign: {
    title: "Bỏ phân xe chuyến",
    description:
      "Chuyến về Chưa phân xe; xe và tài xế rảnh lại, lịch sử phân xe được giữ. Chỉ bỏ được trước khi bàn giao.",
    reason: "Lý do bỏ phân xe",
    confirm: "Bỏ phân xe",
  },
  history: {
    title: "Lịch sử phân xe",
    empty: "Chuyến chưa từng được phân xe.",
    loadFailed: "Không tải được lịch sử phân xe.",
    caption: "Các lần phân xe / bỏ phân xe, mới nhất trước",
    action: {
      ASSIGN: "Phân xe",
      UNASSIGN: "Bỏ phân xe",
      UNKNOWN: "Khác",
    },
    columns: {
      action: "Thao tác",
      vehicle: "Xe",
      driver: "Tài xế",
      detail: "Ghi chú / lý do",
      by: "Người làm",
      at: "Lúc",
    },
  },
  /** Chuyến trước XR-2 (đặt xe thuê ngoài): thông tin cũ chỉ đọc (09 §5.2 ⚠️). */
  legacy: {
    title: "Thông tin đặt xe (cũ)",
    hint: "Chuyến này từng đặt xe thuê ngoài trước khi chuyển sang phân xe của công ty — chỉ để xem.",
    vehiclePlate: "Biển số",
    driver: "Tài xế",
    waybillNo: "Mã vận đơn",
    bookedPrice: "Giá đặt xe (chưa VAT)",
    bookedAt: "Đặt lúc",
    bookedBy: "Người đặt xe",
    note: "Ghi chú đặt xe",
  },
} as const;

export const SHIPPING_ASSIGNMENT_TOAST_MESSAGES = {
  assigned: "Đã phân xe & tài xế",
  reassigned: "Đã đổi xe / tài xế — in lại bộ chứng từ nếu đã in",
  unassigned: "Đã bỏ phân xe",
} as const;

/** Mã lỗi BE của phân xe (hợp đồng P2) → câu tiếng Việt; lỗi bận kèm mã chuyến ở `errors.ts`. */
export const SHIPPING_ASSIGNMENT_ERROR_MESSAGES = {
  LOAD_VEHICLE_NOT_ELIGIBLE:
    "Xe này không phân được — xe phải cùng kho, đúng loại xe của kế hoạch và đang sẵn sàng.",
  LOAD_DRIVER_NOT_ELIGIBLE:
    "Tài xế không còn hợp lệ (đã ngưng, lệch kho hoặc tài khoản bị khoá) — đổi tài xế khác.",
  LOAD_VEHICLE_BUSY: "Xe đang ở một chuyến khác chưa về kho — chọn xe khác.",
  LOAD_DRIVER_BUSY: "Tài xế đang ở một chuyến khác chưa về kho — chọn tài xế khác.",
  LOAD_NOT_ASSIGNED: "Chuyến chưa phân xe & tài xế — phân xe trước.",
  INVALID_LOAD_TRANSITION: "Trạng thái chuyến đã đổi ở nơi khác — thao tác chưa được thực hiện.",
} as const;

/** Lỗi bận có mã chuyến (`details.loadCode`). */
export const SHIPPING_ASSIGNMENT_BUSY_MESSAGES = {
  LOAD_VEHICLE_BUSY: (loadCode: string) => `Xe đang ở chuyến ${loadCode} — chọn xe khác.`,
  LOAD_DRIVER_BUSY: (loadCode: string) => `Tài xế đang ở chuyến ${loadCode} — chọn tài xế khác.`,
} as const;
