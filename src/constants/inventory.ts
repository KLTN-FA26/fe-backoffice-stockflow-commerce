import { SHARED_QUERY_ROOTS } from "./query-roots";

// Wire contract: backend develop 1de8f426, SCRUM-424 / StockOperationsController.
export const INVENTORY_API = {
  adjustments: "/inventory/adjustments",
  adjustment: (id: string) => `/inventory/adjustments/${encodeURIComponent(id)}`,
  approval: (id: string) => `/inventory/adjustments/${encodeURIComponent(id)}/approval`,
  rejection: (id: string) => `/inventory/adjustments/${encodeURIComponent(id)}/rejection`,
  withdrawal: (id: string) => `/inventory/adjustments/${encodeURIComponent(id)}/withdrawal`,
  movements: "/inventory/movements",
  // SCRUM-438 reads — backend develop 0f18f24 InventoryController.
  stockLevels: "/inventory/stock-levels",
  warehouseStockItems: (warehouseId: string) =>
    `/inventory/warehouses/${encodeURIComponent(warehouseId)}/stock-items`,
  atp: "/inventory/stock-items/atp",
  reservations: "/inventory/reservations",
} as const;

export const INVENTORY_QUERY_KEYS = {
  adjustments: "inventory-stock-adjustments",
  movements: "inventory-stock-movements",
  stock: SHARED_QUERY_ROOTS.inventoryStock,
  reservations: "inventory-reservations",
} as const;

// Backend develop 0f18f24 StockStatus — values GET /warehouses/{id}/stock-items?status= accepts.
export const STOCK_STATUSES = [
  "INBOUND",
  "AVAILABLE",
  "QUARANTINE",
  "BLOCKED",
  "DAMAGED",
  "EXPIRED",
] as const;

/**
 * Trạng thái tồn có trong ô lọc. BR-17 (docs 01 §3, chốt 2026-11-05): không theo dõi hạn dùng → không có hàng EXPIRED,
 * nên không đưa vào lựa chọn lọc (BE vẫn trả thì bảng vẫn hiện chữ).
 */
export const STOCK_STATUS_FILTER_VALUES = STOCK_STATUSES.filter((status) => status !== "EXPIRED");

/**
 * Chuỗi status của `StatusDot` cho trạng thái tồn (Title Case 1-1 với enum BE `StockStatus`; nhãn + màu ở
 * `lib/status-map.ts`). Docs 20 §5.1 chỉ có Inbound / Available / Quarantine — giá trị còn lại hiện nguyên văn.
 */
export const STOCK_STATUS_DISPLAY = {
  INBOUND: "Inbound",
  AVAILABLE: "Available",
  QUARANTINE: "Quarantine",
  BLOCKED: "Blocked",
  DAMAGED: "Damaged",
  EXPIRED: "Expired",
} as const satisfies Record<(typeof STOCK_STATUSES)[number], string>;

/** Enum BE → nhãn tiếng Việt từ bảng `labels`; giá trị lạ (BE mới thêm) hiện nguyên văn. */
export function enumLabel(labels: Readonly<Record<string, string>>, value: string): string {
  return labels[value] ?? value;
}

/** Trạng thái tồn BE → chuỗi của `StatusDot`; giá trị lạ giữ nguyên. */
export function stockStatusDisplay(status: string): string {
  const known = STOCK_STATUSES.find((value) => value === status);
  return known ? STOCK_STATUS_DISPLAY[known] : status;
}

// StockBrowsingImpl STOCK_SORT whitelist; the backend default is locationCode ascending.
export const STOCK_ITEM_SORT_FIELDS = [
  "locationCode",
  "sku",
  "lotNumber",
  "onHand",
  "receivedAt",
] as const;
// ReservationStatus / ReleaseReason.
export const RESERVATION_STATUSES = ["HELD", "CONSUMED", "RELEASED", "EXPIRED"] as const;
export const RESERVATION_RELEASE_REASONS = [
  "ORDER_CANCELLED",
  "PAYMENT_FAILED",
  "RESERVATION_EXPIRED",
  "MANUAL_OVERRIDE",
] as const;
export const INVENTORY_SORT_DIRECTIONS = ["asc", "desc"] as const;

// BE `StockAdjustmentReason` — mọi giá trị một phiếu có thể mang (đọc). EXPIRED, SCRAP, SAMPLE, SUBCONTRACT_LOSS
// chỉ còn trong phiếu cũ; COUNT_VARIANCE chỉ do phiếu kiểm kê sinh ra (docs 20 BR-04).
export const STOCK_ADJUSTMENT_REASONS = [
  "DAMAGED",
  "LOST",
  "FOUND",
  "EXPIRED",
  "DATA_CORRECTION",
  "SCRAP",
  "SAMPLE",
  "OTHER",
  "SUBCONTRACT_LOSS",
  "COUNT_VARIANCE",
] as const;

// Lý do người dùng được chọn khi đề nghị điều chỉnh một thùng (docs 20 BR-04). COUNT_VARIANCE không chọn
// được; BE từ chối cả giá trị đó lẫn các lý do cũ (400 VALIDATION_FAILED).
export const STOCK_ADJUSTMENT_REQUEST_REASONS = [
  "DAMAGED",
  "LOST",
  "FOUND",
  "DATA_CORRECTION",
  "OTHER",
] as const;

// Nhãn hiển thị cho lý do điều chỉnh (wire value giữ nguyên khi gửi BE). Docs 20 BR-04 cho nhãn của sáu
// lý do hiện hành; bốn lý do cũ chỉ để đọc lại phiếu đã ghi.
export const STOCK_ADJUSTMENT_REASON_LABELS = {
  DAMAGED: "Thùng hỏng",
  LOST: "Thùng mất",
  FOUND: "Tìm thấy thùng",
  DATA_CORRECTION: "Sửa sai dữ liệu",
  OTHER: "Lý do khác",
  COUNT_VARIANCE: "Chênh lệch kiểm kê",
  EXPIRED: "Hết hạn (phiếu cũ)",
  SCRAP: "Phế phẩm (phiếu cũ)",
  SAMPLE: "Làm mẫu (phiếu cũ)",
  SUBCONTRACT_LOSS: "Hao hụt gia công (phiếu cũ)",
} as const satisfies Record<(typeof STOCK_ADJUSTMENT_REASONS)[number], string>;

export const STOCK_ADJUSTMENT_REASON = {
  OTHER: "OTHER",
  COUNT_VARIANCE: "COUNT_VARIANCE",
} as const;

// BE `AdjustmentDirection` (docs 20 §4.3): ghi giảm cả thùng, hoặc nạp lại thùng `Lost` tìm được.
export const STOCK_ADJUSTMENT_DIRECTIONS = ["WRITE_OFF", "RESTOCK"] as const;
export const STOCK_ADJUSTMENT_DIRECTION = {
  WRITE_OFF: "WRITE_OFF",
  RESTOCK: "RESTOCK",
} as const satisfies Record<(typeof STOCK_ADJUSTMENT_DIRECTIONS)[number], string>;
export const STOCK_ADJUSTMENT_DIRECTION_LABELS = {
  WRITE_OFF: "Ghi giảm cả thùng",
  RESTOCK: "Nạp lại thùng đã mất",
} as const satisfies Record<(typeof STOCK_ADJUSTMENT_DIRECTIONS)[number], string>;

// Backend develop 0f18f24 StockMovement.MovementType — the values GET /movements?type= accepts.
// Responses carry `type` as a String and may hold values newer than this list.
export const STOCK_MOVEMENT_TYPES = [
  "RECEIPT",
  "MOVE",
  "ADJUSTMENT",
  "TRANSFER_OUT",
  "STATUS_CHANGE",
  "PICK",
  "PUT_BACK",
] as const;
export const STOCK_ADJUSTMENT_ACTION = {
  APPROVE: "approve",
  REJECT: "reject",
  WITHDRAW: "withdraw",
} as const;

export const INVENTORY_LIMITS = {
  lpnLength: 30,
  locationLength: 64,
  lotLength: 64,
  noteLength: 1000,
  rejectionLength: 500,
  skuMaxLength: 64,
  // Backend common.persistence.Pages.MAX_PAGE_SIZE (develop 103aa04).
  maxPageSize: 200,
  /** Debounce ô lọc chữ trên header bảng tồn (data-table-mode-a §4.1). */
  searchDebounceMs: 300,
} as const;

export const INVENTORY_MESSAGES = {
  invalidContract: "Dữ liệu tồn kho trả về không đúng định dạng.",
  required: "Trường bắt buộc",
  otherNote: "Cần giải thích khi chọn lý do khác.",
  invalidSku: "SKU gồm 1–64 ký tự chữ, số, '.', '_' hoặc '-', bắt đầu bằng chữ hoặc số.",
  requestFailed: "Không thực hiện được yêu cầu tồn kho.",
} as const;

export const INVENTORY_ROUTES = {
  overview: "/admin/inventory",
  movements: "/admin/movements",
  /** Lịch sử di chuyển lọc sẵn theo một mã vị trí (`?location=`, `useInventoryListFilters`). */
  movementsAt: (locationCode: string) =>
    `/admin/movements?location=${encodeURIComponent(locationCode)}`,
  adjustments: "/admin/inventory/adjustments",
  createAdjustment: "/admin/inventory/adjustments/create",
  adjustment: (id: string) => `/admin/inventory/adjustments/${encodeURIComponent(id)}`,
  /** Thùng hàng (LPN) — tra cứu mọi thùng (docs 20 §4.1). */
  cartons: "/admin/inventory/cartons",
  carton: (lpn: string) => `/admin/inventory/cartons/${encodeURIComponent(lpn)}`,
  // Cách ly / gỡ cách ly thùng (docs 20 §4.8): LPN trên URL `?lpn=`.
  quarantine: "/admin/inventory/quarantine",
} as const;

export const INVENTORY_STORAGE_KEYS = {
  movements: "stockflow:admin:movements:config",
  adjustments: "stockflow:admin:inventory:adjustments:config",
  recentMoves: "stockflow:admin:warehouse-map:moves:config",
  recentMoveColumns: "stockflow:admin:warehouse-map:moves:columns",
  /** Cột đang hiện của hai bảng kho (backoffice-erp-ui A3, "Ẩn hiện cột") — tách khỏi key cỡ trang. */
  movementColumns: "stockflow:admin:movements:columns",
  adjustmentColumns: "stockflow:admin:inventory:adjustments:columns",
} as const;

export const INVENTORY_PAGE_SIZES = [10, 15, 20, 50] as const;
export const INVENTORY_LABELS = {
  movementTitle: "Lịch sử biến động tồn kho",
  skuMovementsTitle: "Biến động gần đây",
  // BE `GET /inventory/movements` chưa lọc theo kho (`location` khớp đúng một mã vị trí)
  movementSubtitle: "Sổ kho theo SKU và vị trí — số lượng theo đơn vị cơ sở của SKU.",
  adjustmentTitle: "Điều chỉnh tồn kho",
  createAdjustment: "Tạo điều chỉnh",
  createAdjustmentAria: "Tạo mới phiếu điều chỉnh tồn",
  createAdjustmentTooltip: "Tạo phiếu điều chỉnh tồn",
  adjustmentDetail: "Chi tiết điều chỉnh",
  adjustmentNumber: "Mã điều chỉnh",
  adjustmentProfile: "Hồ sơ phiếu điều chỉnh",
  adjustmentLifecycle: "Vòng đời phiếu điều chỉnh",
  adjustmentReason: "Lý do điều chỉnh",
  adjustmentDelta: "Chênh lệch",
  carton: "Thùng",
  lpn: "LPN thùng",
  lpnPlaceholder: "Quét hoặc nhập LPN, ví dụ LPN-20261110-000001",
  lpnUse: (lpn: string) => `Dùng LPN ${lpn}`,
  lpnTypeMore: (min: number) => `Gõ ít nhất ${min} ký tự để tìm thùng.`,
  lpnLoading: "Đang tìm thùng…",
  lpnNotFound: (lpn: string) => `Không tra được thùng ${lpn} — kiểm lại mã trước khi gửi.`,
  lpnInfo: "Thông tin thùng",
  lpnNone: "Không thấy thùng khớp — gõ đủ mã để dùng.",
  direction: "Chiều điều chỉnh",
  chooseDirection: "Chọn chiều điều chỉnh",
  cartonWholeDelta: (sign: "+" | "−", units: number | null) =>
    units === null
      ? `${sign}1 thùng`
      : `${sign}1 thùng (${sign}${units.toLocaleString("vi-VN")} cái)`,
  countVarianceNoWithdraw: "Chênh lệch kiểm kê chỉ được duyệt hoặc từ chối, không rút lại.",
  status: "Trạng thái",
  requestedAt: "Ngày yêu cầu",
  requestedBy: "Người yêu cầu",
  decidedBy: "Người quyết định",
  // Phiếu do kiểm kê sinh ra: người đã đếm dòng đó (cũng không được tự duyệt)
  countedBy: "Người đếm",
  // Sổ biến động: người thực hiện; dòng không có người (hệ thống) → "Hệ thống"
  actor: "Người thực hiện",
  systemActor: "Hệ thống",
  // Dòng điều chỉnh: `actorId` là người duyệt, kèm người đề nghị / người đếm ở dòng phụ
  requestedByLine: (name: string) => `Đề nghị: ${name}`,
  countedByLine: (name: string) => `Đếm: ${name}`,
  decidedAt: "Thời điểm quyết định",
  postedAt: "Thời điểm ghi sổ",
  withdrawnAt: "Thời điểm rút yêu cầu",
  note: "Giải thích",
  noAdjustments: "Chưa có điều chỉnh tồn kho",
  noAdjustmentsDescription: "Tạo yêu cầu điều chỉnh và chuyển cho người duyệt.",
  approvalPolicy: "Mọi điều chỉnh cần người khác phê duyệt trước khi cập nhật tồn kho.",
  approve: "Duyệt và ghi sổ",
  reject: "Từ chối điều chỉnh",
  withdraw: "Rút yêu cầu",
  submitAdjustment: "Gửi yêu cầu điều chỉnh",
  submitting: "Đang xử lý…",
  chooseReason: "Chọn lý do",
  cancelCreate: "Huỷ",
  approveDescription: "Phê duyệt sẽ cập nhật số lượng tồn và ghi nhận một biến động kho.",
  rejectDescription: "Nhập lý do từ chối yêu cầu điều chỉnh.",
  withdrawDescription: "Rút yêu cầu đang chờ duyệt. Số lượng tồn chưa được thay đổi.",
  rejectionReason: "Lý do từ chối",
  cancel: "Quay lại",
  sku: "SKU",
  skuSearch: "Tìm theo SKU",
  location: "Vị trí",
  movementType: "Loại biến động",
  all: "Tất cả",
  // BE `location` khớp ĐÚNG một mã vị trí (sổ kho: vị trí nguồn hoặc đích)
  locationFilter: "Vị trí — nhập đúng mã",
  optionSearch: "Tìm…",
  optionEmpty: "Không có lựa chọn",
  summaryColumns: "Cột hiển thị",
  viewDetail: "Xem chi tiết",
  apply: "Áp dụng bộ lọc",
  reset: "Bỏ bộ lọc",
  noMovements: "Chưa có biến động tồn kho",
  noMovementsDescription: "Các giao dịch nhập, chuyển và điều chỉnh sẽ xuất hiện trong sổ kho.",
  noResults: "Không tìm thấy kết quả",
  noResultsDescription: "Thử thay đổi SKU, vị trí hoặc bộ lọc.",
  loadError: "Không tải được dữ liệu tồn kho",
  retry: "Thử lại",
  denied: "Bạn không có quyền xem tồn kho",
  deniedDescription: "Liên hệ quản trị viên để được cấp quyền phù hợp.",
  fetching: "Đang cập nhật dữ liệu",
  trace: "Mã tra cứu",
  perPage: "Dòng/trang",
  previous: "Trang trước",
  next: "Trang sau",
  showing: "Hiển thị",
  page: "Trang",
  occurredAt: "Thời điểm",
  quantity: "Số lượng",
  lot: "Lô",
  /** Cột ghép của sổ kho: mã thùng, lô ở dòng dưới. */
  lpnLot: "LPN / Lô",
  reference: "Chứng từ nguồn",
  reason: "Lý do",
  missing: "—",
  // ADR-0011 (BE, issue #305): cartons are the main stock figure, units the secondary one.
  cartonCount: (count: number) => `${count.toLocaleString("vi-VN")} thùng`,
  unitCount: (count: number) => `${count.toLocaleString("vi-VN")} cái`,
  statusTransition: "→",
  filtered: "Đang áp dụng bộ lọc",
  offline: "Mất kết nối — thay đổi chưa được lưu.",
  // Tổng quan tồn kho: danh sách SKU → tồn của SKU (gộp Hồ sơ hàng tồn, 2026-12)
  overviewTitle: "Tổng quan tồn kho",
  stockLevelsTitle: "Tồn theo kho",
  warehouse: "Kho",
  onHand: "Tồn thực tế",
  available: "Hàng khả dụng",
  reserved: "Đã giữ chỗ",
  // SCRUM-146 (BE #202): the book quantity of a slot under an open count is hidden from counters.
  hiddenDuringCount: "Đang kiểm kê",
  hiddenDuringCountHint: "Số tồn được ẩn trong lúc kiểm kê",
  allocated: "Đã phân bổ",
  atp: "ATP",
  noStockLevels: "SKU này không có tồn kho",
  noStockLevelsDescription: "Kiểm tra lại mã SKU hoặc phạm vi kho bạn được xem.",
  /** Ô chọn kho ở thanh tiêu đề mục "Tồn theo vị trí và lô" — mặc định kho đầu tiên của bảng "Tồn theo kho". */
  warehousePicker: "Chọn kho",
  directoryLoading: "Đang xác định kho",
  directoryUnavailable: "Không tải được danh mục kho",
  directoryForbidden: "Không có quyền xem danh mục kho",
  warehouseUnresolved: "Không tìm thấy kho này trong danh mục kho",
  warehouseDetailUnavailable: "Chưa xác định được kho nên chưa xem được chi tiết vị trí và ATP.",
  stockItemsTitle: "Tồn theo vị trí và lô",
  stockItemsLpns: "LPN",
  stockItemsLpnsTruncated:
    "Kho có nhiều thùng của SKU này hơn số tải được — dòng thiếu LPN tra ở màn Thùng hàng.",
  // Lọc trên header bảng tồn theo vị trí và lô (backoffice-erp-ui A5): vị trí / lô / trạng thái là tham số BE
  stockItemsFilter: {
    placeholder: (label: string) => `Lọc theo ${label.toLocaleLowerCase("vi")}…`,
    statusSearch: "Tìm trạng thái…",
    statusNone: "Không có trạng thái",
    lpnPageOnly: "Lọc LPN chỉ trong trang đang xem.",
    pageOnly: "Lọc theo đơn / vị trí / lô chỉ trong trang đang xem.",
    holdsEmptyTitle: "Không có giữ chỗ khớp bộ lọc",
    movementsEmptyTitle: "Không có biến động khớp bộ lọc",
    statusPageOnly: "Lọc trạng thái chỉ trong trang đang xem.",
    typeSearch: "Tìm loại biến động…",
    typeNone: "Không có loại",
    emptyTitle: "Không có dòng tồn khớp bộ lọc",
    clear: "Bỏ bộ lọc",
  },
  /** Trạng thái tồn BE → chữ (docs 20 §5.1; giá trị ngoài docs dịch theo nghĩa enum). */
  stockStatusLabel: {
    INBOUND: "Hàng vào",
    AVAILABLE: "Khả dụng",
    QUARANTINE: "Cách ly",
    BLOCKED: "Bị chặn",
    DAMAGED: "Hư hỏng",
    EXPIRED: "Hết hạn",
  },
  /** BE `StockMovement.referenceType` (chứng từ sinh dòng sổ) → chữ; giá trị lạ hiện nguyên văn. */
  movementReferenceLabel: {
    GOODS_RECEIPT: "Phiếu nhận",
    GOODS_RECEIPT_LINE: "Dòng phiếu nhận",
    RETURN_RECEIPT: "Phiếu nhập hàng hoàn",
    PUTAWAY_TASK: "Việc cất hàng",
    MOVE_TASK: "Lệnh di chuyển",
    PICK_LINE: "Dòng lấy hàng",
    CARTON_CHECK: "Kiểm thùng",
    COUNT_LINE: "Dòng kiểm kê",
    STOCK_ADJUSTMENT: "Phiếu điều chỉnh",
    QC_INSPECTION: "Kiểm tra chất lượng",
    STOCK_PACKAGE: "Thùng hàng",
    EXPIRY_SWEEP: "Quét hết hạn",
  },
  /** BE `ReservationStatus` → chữ. */
  reservationStatusLabel: {
    HELD: "Đang giữ",
    CONSUMED: "Đã lấy hàng",
    RELEASED: "Đã nhả",
    EXPIRED: "Hết hạn giữ",
  },
  /** BE `ReleaseReason` → chữ. */
  releaseReasonLabel: {
    ORDER_CANCELLED: "Đơn bị huỷ",
    PAYMENT_FAILED: "Thanh toán thất bại",
    RESERVATION_EXPIRED: "Hết hạn giữ chỗ",
    MANUAL_OVERRIDE: "Nhả thủ công",
  },
  receivedAt: "Thời điểm nhận",
  noStockItems: "Kho này không còn dòng tồn nào của SKU",
  reservationsTitle: "Giữ chỗ",
  order: "Mã đơn hàng",
  reservedAt: "Giữ lúc",
  releaseReason: "Lý do giải phóng",
  closedAt: "Đóng lúc",
  noReservations: "SKU này không có giữ chỗ nào",
  onlySelectedWarehouse: "Chỉ giữ chỗ tại kho đang xem",
} as const;

export const STOCK_MOVEMENT_LABELS = {
  RECEIPT: "Nhập hàng",
  MOVE: "Chuyển vị trí",
  ADJUSTMENT: "Điều chỉnh",
  TRANSFER_OUT: "Xuất điều chuyển",
  STATUS_CHANGE: "Đổi trạng thái tồn",
  PICK: "Lấy hàng",
  PUT_BACK: "Trả hàng về vị trí",
} as const satisfies Record<(typeof STOCK_MOVEMENT_TYPES)[number], string>;

// Inventory API failures by BE `errorCode` (develop 0f18f24 ErrorCode.java). Never show the
// backend `message`: it is English prose, not a contract.
export const INVENTORY_ERROR_MESSAGES = {
  // BE ErrorCode.ADJUSTMENT_SELF_APPROVAL: cả người đề nghị lẫn — với chênh lệch kiểm kê — người đã đếm dòng đó.
  selfApproval:
    "Người tạo yêu cầu — hoặc người đã đếm dòng kiểm kê tạo ra chênh lệch này — không thể tự duyệt hay từ chối.",
  transition: "Trạng thái yêu cầu đã thay đổi nên thao tác này không còn khả dụng.",
  concurrentChange: "Yêu cầu vừa được người khác cập nhật. Dữ liệu mới nhất đã được tải lại.",
  notRequester: "Chỉ người tạo yêu cầu mới được rút yêu cầu điều chỉnh.",
  countVarianceNoWithdraw: "Chênh lệch kiểm kê chỉ được duyệt hoặc từ chối, không rút lại.",
  cartonNotFound: "Không tìm thấy thùng có LPN này trong phạm vi kho bạn được xem.",
  cartonTransition:
    "Thùng đang ở trạng thái không cho phép thao tác này: ghi giảm cần thùng đang trong kho, nạp lại cần thùng đã thất lạc.",
  cartonHeld:
    "Thùng đang được giữ cho một đơn hàng. Nhả hoặc phân bổ lại thùng cho đơn trước, rồi mới điều chỉnh.",
  cartonUnderCount: "Thùng đang nằm trên một phiếu kiểm kê nên chưa điều chỉnh được.",
  cartonAdjustmentPending: "Thùng này đã có một điều chỉnh khác đang chờ duyệt.",
  cartonDecisionPending: "Thùng này đang chờ một quyết định khác (cất hàng hoặc ghi giảm).",
  reasonNotForCarton:
    "Điều chỉnh thùng chỉ dùng lý do thùng hỏng, thùng mất, tìm thấy thùng, sửa sai dữ liệu hoặc lý do khác.",
  outOfScope: "Bạn không có quyền với dữ liệu tồn kho của kho này.",
  stockItemNotFound: "Không tìm thấy tồn kho của SKU/lô tại vị trí này.",
  adjustmentNotFound:
    "Yêu cầu điều chỉnh không tồn tại, không thuộc phạm vi kho bạn được xem hoặc đang ẩn trong lúc kiểm kê.",
  insufficientStock:
    "Không đủ tồn khả dụng để ghi sổ: số lượng sau điều chỉnh sẽ thấp hơn số đang giữ chỗ.",
  policyConflict: "Chính sách tồn kho hiện tại không cho phép thực hiện điều chỉnh này.",
  validation: "Dữ liệu chưa hợp lệ. Vui lòng kiểm tra lại các trường đã nhập.",
  forbidden: "Bạn không có quyền thực hiện thao tác này với dữ liệu tồn kho.",
  notFound: "Dữ liệu tồn kho yêu cầu không tồn tại hoặc không thuộc phạm vi của bạn.",
  conflict: "Dữ liệu tồn kho đã thay đổi. Vui lòng tải lại rồi thử lại.",
  network: "Không kết nối được máy chủ. Vui lòng kiểm tra mạng.",
  server: "Đã xảy ra lỗi khi xử lý yêu cầu tồn kho. Vui lòng thử lại.",
  warehouseNotFound: "Kho này không tồn tại hoặc đã bị xoá khỏi danh mục kho.",
  unsupportedParameter: "Tham số tra cứu tồn kho không được hỗ trợ. Vui lòng tải lại trang.",
} as const;

export const INVENTORY_ERROR_TITLES = {
  notFound: "Không tìm thấy dữ liệu tồn kho",
  adjustmentNotFound: "Không tìm thấy yêu cầu điều chỉnh",
  network: "Không kết nối được máy chủ",
  actionFailed: "Không thực hiện được thao tác",
} as const;

export type AdjustmentAction =
  (typeof STOCK_ADJUSTMENT_ACTION)[keyof typeof STOCK_ADJUSTMENT_ACTION];

/** Nhãn / mô tả hộp xác nhận của thao tác duyệt phiếu điều chỉnh — dùng ở nút trang chi tiết và menu "⋯" danh sách. */
export const ADJUSTMENT_ACTION_LABELS = {
  [STOCK_ADJUSTMENT_ACTION.APPROVE]: INVENTORY_LABELS.approve,
  [STOCK_ADJUSTMENT_ACTION.REJECT]: INVENTORY_LABELS.reject,
  [STOCK_ADJUSTMENT_ACTION.WITHDRAW]: INVENTORY_LABELS.withdraw,
} as const satisfies Record<AdjustmentAction, string>;
export const ADJUSTMENT_ACTION_DESCRIPTIONS = {
  [STOCK_ADJUSTMENT_ACTION.APPROVE]: INVENTORY_LABELS.approveDescription,
  [STOCK_ADJUSTMENT_ACTION.REJECT]: INVENTORY_LABELS.rejectDescription,
  [STOCK_ADJUSTMENT_ACTION.WITHDRAW]: INVENTORY_LABELS.withdrawDescription,
} as const satisfies Record<AdjustmentAction, string>;
