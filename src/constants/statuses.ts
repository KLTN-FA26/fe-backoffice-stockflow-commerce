/**
 * Trạng thái phiếu nhận. Docs 03 §5 (sau rescope 04/11) còn 4 trạng thái: `Draft` → `In Putaway` → `Closed`, hoặc
 * `Cancelled`. Enum BE `GoodsReceiptStatus` vẫn giữ `PENDING_APPROVAL` và `CONFIRMED` (phiếu cũ / bước trung gian
 * trong transaction xác nhận) nên FE vẫn đọc được hai mã này. `IN_QC` đã bỏ cùng QC ở kho (docs 03 BR-07, BE 2b).
 */
export const RECEIPT_STATUSES = [
  "Draft",
  "Pending Approval",
  "Confirmed",
  "In Putaway",
  "Closed",
  "Cancelled",
] as const;

export const RECEIPT_STATUS = {
  CANCELLED: "Cancelled",
  CLOSED: "Closed",
  CONFIRMED: "Confirmed",
  DRAFT: "Draft",
  IN_PUTAWAY: "In Putaway",
  PENDING_APPROVAL: "Pending Approval",
} as const satisfies Record<string, ReceiptStatus>;

/** Mã trạng thái BE `GoodsReceiptStatus` — map 1-1 với `RECEIPT_STATUSES`. */
export const RECEIPT_API_STATUSES = [
  "DRAFT",
  "PENDING_APPROVAL",
  "CONFIRMED",
  "IN_PUTAWAY",
  "CLOSED",
  "CANCELLED",
] as const;

/** BE ↔ FE cho trạng thái phiếu nhận. Đảo chiều qua `RECEIPT_API_STATUS_BY_STATUS`. */
export const RECEIPT_STATUS_BY_API = {
  DRAFT: "Draft",
  PENDING_APPROVAL: "Pending Approval",
  CONFIRMED: "Confirmed",
  IN_PUTAWAY: "In Putaway",
  CLOSED: "Closed",
  CANCELLED: "Cancelled",
} as const satisfies Record<ReceiptApiStatus, ReceiptStatus>;

export const RECEIPT_API_STATUS_BY_STATUS = {
  Draft: "DRAFT",
  "Pending Approval": "PENDING_APPROVAL",
  Confirmed: "CONFIRMED",
  "In Putaway": "IN_PUTAWAY",
  Closed: "CLOSED",
  Cancelled: "CANCELLED",
} as const satisfies Record<ReceiptStatus, ReceiptApiStatus>;

/**
 * Loại phiếu — BE `GoodsReceiptType`: `PRODUCTION` = theo Đơn sản xuất (docs 03 §4.1), `RETURN` = hàng hoàn
 * (§4.2, màn riêng `features/return`), `PURCHASE` = phiếu mua hàng cũ, BE chỉ còn cho đọc và huỷ (4A-8).
 */
export const RECEIPT_TYPE_API = ["PURCHASE", "PRODUCTION", "RETURN"] as const;

export const RECEIPT_TYPE = {
  PRODUCTION: "PRODUCTION",
  PURCHASE: "PURCHASE",
  RETURN: "RETURN",
} as const satisfies Record<string, ReceiptTypeApi>;

/**
 * Thùng có LPN — BE `inventory.StockPackageStatus` (SCRUM-473). `VOID` (bị loại khi còn đếm) không bao giờ
 * có trong `GoodsReceiptResponse.Line.packages` nên không liệt kê.
 */
export const STOCK_PACKAGE_API_STATUSES = ["RECEIVING", "IN_STOCK", "CONSUMED", "LOST"] as const;

/** Chuỗi status của `StatusDot` (Title Case 1-1 với enum BE; nhãn + màu ở `lib/status-map.ts`). */
export const STOCK_PACKAGE_STATUS_BY_API = {
  RECEIVING: "Receiving",
  IN_STOCK: "In Stock",
  CONSUMED: "Consumed",
  LOST: "Lost",
} as const satisfies Record<StockPackageApiStatus, string>;

/**
 * Trạng thái lấy hàng của task xuất kho — HỆ QUY CHIẾU LÀ BE, không phải docs.
 * Mỗi giá trị BE `fulfillment/internal/domain/PickStatus.java` ứng đúng 1 tên hiển thị = chính tên
 * enum BE viết Title Case (như module phiếu nhận: `DRAFT` → `Draft`); trùng docs 07 §5.1
 * (`Pending` / `Picking` / `Staged` / `Picked` / `Cancelled`). BE đổi enum thì FE mới đổi theo.
 * `STAGED` (BE 4C-5, docs 07 §5.1): task đích STAGING đã lấy hết dòng về khu chờ xuất, chờ chuyển sang khu
 * xuất hàng. `SHORT` đã bỏ khỏi enum task — thiếu hàng là trạng thái của DÒNG (`PickLineStatus.SHORT`).
 */
export const PICK_STATUSES = ["Pending", "Picking", "Staged", "Picked", "Cancelled"] as const;

export const PICK_STATUS = {
  PENDING: "Pending",
  PICKING: "Picking",
  STAGED: "Staged",
  PICKED: "Picked",
  CANCELLED: "Cancelled",
} as const satisfies Record<PickApiStatus, PickStatus>;

/** BE `fulfillment/internal/domain/PickStatus.java` — giá trị nhận qua API. */
export const PICK_API_STATUSES = ["PENDING", "PICKING", "STAGED", "PICKED", "CANCELLED"] as const;

/** Đổi 1-1 giá trị BE → tên hiển thị; khoá theo enum BE nên BE thêm giá trị là typecheck báo. */
export const PICK_STATUS_BY_API = PICK_STATUS;

/**
 * Đơn đang chờ hàng trong danh sách chờ tạo task (BE `TaskCandidateResponse.orderStatus`, docs 07 §4.1 bước 1): lấy
 * trước phần đã giữ về khu chờ xuất, hoặc sang khu xuất hàng khi Sale cho phép giao một phần (bước 2). Mã BE
 * `order/api/OrderStatus.java`.
 */
export const TASK_CANDIDATE_AWAITING_STOCK = "AWAITING_STOCK";

/**
 * Đích lấy hàng của task — BE `fulfillment/api/PickDestination.java` (docs 07 §1, §3 "Đích lấy hàng"):
 * `DISPATCH` = khu xuất hàng (mặc định, trừ tồn ngay khi quét), `STAGING` = khu chờ xuất (chỉ chuyển vị
 * trí, chưa trừ tồn).
 */
export const PICK_DESTINATIONS = ["DISPATCH", "STAGING"] as const;

export const PICK_DESTINATION = {
  DISPATCH: "DISPATCH",
  STAGING: "STAGING",
} as const satisfies Record<PickDestination, PickDestination>;

/**
 * Lý do báo thiếu — BE `fulfillment/internal/domain/ShortPickReason.java` (docs 07 §4.4 bước 9: "báo thiếu
 * kèm vị trí và lý do"): không thấy thùng ở vị trí, hoặc thùng hư hỏng không giao được.
 */
export const SHORT_PICK_REASONS = ["NOT_FOUND", "DAMAGED"] as const;

export const SHORT_PICK_REASON = {
  NOT_FOUND: "NOT_FOUND",
  DAMAGED: "DAMAGED",
} as const satisfies Record<ShortPickReason, ShortPickReason>;

/**
 * Trạng thái một DÒNG lấy hàng (= một thùng LPN, docs 07 §5.2) — HỆ QUY CHIẾU LÀ BE
 * `fulfillment/internal/domain/PickLineStatus.java`, tên enum BE viết Title Case 1-1 như `PICK_STATUSES`.
 * `STAGED` (BE 4C-5): thùng đã chuyển sang khu chờ xuất, còn giữ cho đơn, chưa trừ tồn. Dòng SHORT được phân
 * bổ lại thì thành CANCELLED (giữ `shortQty`) và sinh dòng OPEN mới.
 */
export const PICK_LINE_STATUSES = [
  "Open",
  "Staged",
  "Picked",
  "Short",
  "Cancelled",
  "Put Back",
] as const;

/** BE `PickLineStatus` — giá trị nhận qua API. */
export const PICK_LINE_API_STATUSES = [
  "OPEN",
  "STAGED",
  "PICKED",
  "SHORT",
  "CANCELLED",
  "PUT_BACK",
] as const;

export const PICK_LINE_STATUS = {
  OPEN: "Open",
  STAGED: "Staged",
  PICKED: "Picked",
  SHORT: "Short",
  CANCELLED: "Cancelled",
  PUT_BACK: "Put Back",
} as const satisfies Record<PickLineApiStatus, PickLineStatus>;

/** Đổi 1-1 giá trị BE → tên hiển thị; khoá theo enum BE. */
export const PICK_LINE_STATUS_BY_API = PICK_LINE_STATUS;

/**
 * Trạng thái phiên kiểm thùng của task — HỆ QUY CHIẾU LÀ BE `fulfillment/internal/domain/PackStatus.java`
 * (docs 08 §5.1: `Pending` / `In Progress` / `Completed` / `Cancelled`), cùng quy tắc với `PICK_STATUSES`.
 * `IN_PROGRESS` = người kiểm đã bắt đầu (`packing-start`) và vẫn ở đó khi hoàn tất một phần; `COMPLETED` =
 * đã kiểm đủ thùng và mọi thùng đã có shipment. Không còn `ON_HOLD` (không có bước giữ vì kiểm tra thiết kế —
 * BE V20261108000500) và `PACKING` / `PACKED` đã đổi tên (BE V20261113000700).
 */
export const PACK_STATUSES = ["Pending", "In Progress", "Completed", "Cancelled"] as const;

export const PACK_STATUS = {
  PENDING: "Pending",
  IN_PROGRESS: "In Progress",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
} as const satisfies Record<PackApiStatus, PackStatus>;

/** BE `fulfillment/internal/domain/PackStatus.java` — giá trị nhận qua API. */
export const PACK_API_STATUSES = ["PENDING", "IN_PROGRESS", "COMPLETED", "CANCELLED"] as const;

/** Đổi 1-1 giá trị BE → tên hiển thị; khoá theo enum BE nên BE thêm giá trị là typecheck báo. */
export const PACK_STATUS_BY_API = PACK_STATUS;

/**
 * Trạng thái thùng giao ở trạm kiểm thùng — BE `PackageStatus` (4C-6), docs 08 §5.2: `To Check` → `Checked` →
 * `Labeled`; `Removed` là cuối. Tên hiển thị nguyên văn docs. (`OPEN` / `SEALED` / `VOIDED` của trạm đóng gói cũ
 * vẫn còn trong `PACKAGE_API_STATUSES` cho màn Giao hàng cho tới khi màn đó đổi.)
 */
export const CARTON_STATUSES = ["To Check", "Checked", "Labeled", "Removed"] as const;

export const CARTON_API_STATUSES = ["TO_CHECK", "CHECKED", "LABELED", "REMOVED"] as const;

export const CARTON_STATUS = {
  TO_CHECK: "To Check",
  CHECKED: "Checked",
  LABELED: "Labeled",
  REMOVED: "Removed",
} as const satisfies Record<CartonApiStatus, CartonStatus>;

/** BE `CartonCheck.RemovalReason` — vì sao thùng bị loại: hư hỏng khi kiểm, hoặc đơn huỷ khi chưa thùng nào dán nhãn. */
// BE `CartonCheck.RemovalReason`: hư hỏng (08 §4.2 bước 4), đơn huỷ trước khi dán nhãn (08 BR-04), Sale đóng phần còn
// lại khi thùng chưa dán nhãn (17 §4.8 bước 33)
export const CARTON_REMOVAL_REASONS = ["DAMAGED", "ORDER_CANCELLED", "REMAINDER_CLOSED"] as const;

/**
 * BE `fulfillment/internal/domain/PackageStatus.java` — mọi giá trị BE có thể trả cho một kiện/thùng trong lô giao:
 * kiện trạm đóng gói cũ (PR #136) và thùng giao ở trạm kiểm thùng (4C-6, docs 08 §5.2). Lô giao chở thùng `LABELED`.
 */
export const PACKAGE_API_STATUSES = [
  "OPEN",
  "SEALED",
  "VOIDED",
  "TO_CHECK",
  "CHECKED",
  "LABELED",
  "REMOVED",
] as const;

/** BE `PackageType.java` (PR #136) — loại kiện; mặc định CARTON khi không gửi. */
export const PACKAGE_TYPES = ["CARTON", "BAG", "PALLET", "CRATE", "OTHER"] as const;

/** BE `ShipmentStatus.java` (PR #136, kltn-docs 09 §5) — lô giao do bước đóng gói tạo ra. */
export const PACK_SHIPMENT_API_STATUSES = [
  "READY_TO_DISPATCH",
  "HANDED_OVER",
  "DELIVERED",
  // P5 (docs 09 §5.1, BR-52): khách nhận hàng, có thùng bị từ chối theo tiêu chí hoặc thiếu
  "DELIVERED_WITH_EXCEPTIONS",
  "DELIVERY_FAILED",
  "RETURNED",
  "CANCELLED",
] as const;

/** Tên trạng thái lô giao (`PACK_SHIPMENT_API_STATUSES`) để so sánh không gõ tay chuỗi. */
export const PACK_SHIPMENT_STATUS = {
  READY_TO_DISPATCH: "READY_TO_DISPATCH",
  HANDED_OVER: "HANDED_OVER",
  DELIVERED: "DELIVERED",
  DELIVERED_WITH_EXCEPTIONS: "DELIVERED_WITH_EXCEPTIONS",
  DELIVERY_FAILED: "DELIVERY_FAILED",
  RETURNED: "RETURNED",
  CANCELLED: "CANCELLED",
} as const satisfies Record<string, (typeof PACK_SHIPMENT_API_STATUSES)[number]>;

/** BE `DeliveryMode.java` — PARCEL (gửi kiện cho bên vận chuyển) hoặc FULL_TRUCKLOAD (nguyên xe, kế hoạch xếp xe). */
export const DELIVERY_MODES = ["PARCEL", "FULL_TRUCKLOAD"] as const;
export type DeliveryMode = (typeof DELIVERY_MODES)[number];

/** Trạng thái kiện / lô giao → chuỗi status của `StatusDot` (nhãn + màu ở `lib/status-map.ts`). */
export const PACKAGE_STATUS_DISPLAY = {
  OPEN: "Package Open",
  SEALED: "Sealed",
  VOIDED: "Voided",
  TO_CHECK: CARTON_STATUS.TO_CHECK,
  CHECKED: CARTON_STATUS.CHECKED,
  LABELED: CARTON_STATUS.LABELED,
  REMOVED: CARTON_STATUS.REMOVED,
  UNKNOWN: "UNKNOWN",
} as const;

export const PACK_SHIPMENT_STATUS_DISPLAY = {
  READY_TO_DISPATCH: "Ready to Dispatch",
  HANDED_OVER: "Handed Over",
  DELIVERED: "Delivered",
  DELIVERED_WITH_EXCEPTIONS: "Delivered with Exceptions",
  DELIVERY_FAILED: "Delivery Failed",
  RETURNED: "Returned",
  CANCELLED: "Cancelled",
  UNKNOWN: "UNKNOWN",
} as const;

/**
 * Vòng đời sản phẩm — docs 01 §5.1 (chốt lại 2026-12-04, vòng đời mới), BE `ProductStatus`:
 * Draft → Published ⇄ Unpublished; Draft / Published / Unpublished → Discontinued (cuối). Không còn gửi duyệt /
 * duyệt / từ chối, không còn tạm ngưng / tiếp tục (Pending Approval, Approved, Inactive đã bỏ).
 */
export const PRODUCT_STATUSES = [
  "Draft",
  "Published",
  "Unpublished",
  "Discontinued",
  // Trạng thái BE chưa biết (BE mở rộng danh sách) — hiển thị "Không rõ", không chặn cả trang.
  "UNKNOWN",
] as const;

export const PRODUCT_STATUS = {
  DISCONTINUED: "Discontinued",
  DRAFT: "Draft",
  PUBLISHED: "Published",
  UNKNOWN: "UNKNOWN",
  UNPUBLISHED: "Unpublished",
} as const satisfies Record<string, ProductStatus>;

/**
 * Vòng đời quy cách (biến thể theo trục) — docs 01 §5.2 (chốt lại 2026-12-04, vòng đời mới), BE `VariantStatus`:
 * DRAFT → PUBLISHED ⇄ UNPUBLISHED; DRAFT / PUBLISHED / UNPUBLISHED → OBSOLETE (cuối). `ACTIVE` / `BLOCKED` và cờ
 * "đánh dấu lên sàn" đã gộp vào PUBLISHED / UNPUBLISHED.
 */
export const VARIANT_STATUSES = ["DRAFT", "PUBLISHED", "UNPUBLISHED", "OBSOLETE"] as const;

export const VARIANT_STATUS = {
  DRAFT: "DRAFT",
  OBSOLETE: "OBSOLETE",
  PUBLISHED: "PUBLISHED",
  UNPUBLISHED: "UNPUBLISHED",
} as const satisfies Record<string, VariantStatus>;

/**
 * Lý do một quy cách đang UNPUBLISHED (BE `VariantResponse.unpublishedCause`, docs 01 §5.2): PRODUCT = do sản phẩm
 * ngừng xuất bản (xuất bản lại sản phẩm thì tự về), OWN = ngừng tự thân (bật tay từng cái).
 */
export const VARIANT_UNPUBLISHED_CAUSES = ["PRODUCT", "OWN"] as const;

export const SKU_STATUSES = ["Active", "Blocked", "Obsolete"] as const;

export const SKU_STATUS = {
  ACTIVE: "Active",
  BLOCKED: "Blocked",
  OBSOLETE: "Obsolete",
} as const satisfies Record<string, SkuStatus>;

/**
 * Order — đúng 19 trạng thái của BE `order/api/OrderStatus.java` (BE PR #133, SCRUM-239/246/247),
 * ánh xạ 1-1 với mã wire (PENDING_PAYMENT ↔ "Pending Payment"…, xem features/order/status-map.ts).
 * `IN_FULFILMENT` đã bị BE bỏ (tách PICKING / PACKED), `PAID` cũ là CONFIRMED.
 *
 * Đây là các trạng thái FE HIỂU — nguồn cho bộ lọc, URL và tham số gửi BE. KHÔNG gồm `UNKNOWN`:
 * trạng thái BE lạ đọc về thành `ORDER_STATUS_UNKNOWN` (xem `ORDER_READ_STATUSES`).
 */
export const ORDER_STATUSES = [
  "Draft",
  "Pending Contract",
  "Pending Payment",
  "Confirmed",
  "Awaiting Stock",
  "In Production",
  "Ready to Fulfill",
  "Picking",
  "Partially Fulfilled",
  "Packed",
  "On Hold",
  "Shipped",
  "Delivery Failed",
  "Delivered",
  "Return Requested",
  "Returned",
  "Refunded",
  "Partially Refunded",
  "Completed",
  "Cancelled",
  "Closed",
] as const;

/**
 * Phần 9 (gộp vào P8, docs 15 BR-39, TT-8; hợp đồng API P8 §H): đơn của ca giao thất bại không còn ghi mới `Refunded` /
 * `Partially Refunded` — thông tin hoàn nằm ở phần thanh toán của đơn (phải hoàn / đã hoàn / đã chuyển thành khoản trừ /
 * còn phải hoàn). Vẫn đọc và lọc được cho dữ liệu cũ (và đường trả hàng cũ — RMA — BE chưa đổi ở đợt này), nhưng bộ lọc
 * gắn nhãn "dữ liệu cũ" để không ai chờ đơn mới rơi vào đó.
 */
export const ORDER_LEGACY_REFUND_STATUSES = ["Refunded", "Partially Refunded"] as const;

/**
 * Phần 9 (docs 17 §5.1, GT-34): giao thất bại không còn đưa ĐƠN sang `Delivery Failed` — đơn giữ `Shipped` /
 * `Partially Fulfilled`, ca giao thất bại nằm ở hồ sơ. BE đã chuyển các đơn cũ đi (V20270402001000), nên trạng thái này
 * cũng chỉ còn ở dữ liệu cũ. Bộ lọc gắn nhãn "dữ liệu cũ" cho cả ba.
 */
export const ORDER_LEGACY_STATUSES = [...ORDER_LEGACY_REFUND_STATUSES, "Delivery Failed"] as const;

/**
 * Trạng thái phòng thủ khi đọc: BE trả chuỗi ngoài 21 trạng thái đã biết (BE thêm sau, hoặc mã cũ
 * IN_FULFILMENT / PAID) → hiển thị "Không rõ", không có chuyển tiếp / thao tác nào. Chỉ để ĐỌC —
 * không bao giờ là giá trị lọc / gửi BE.
 */
export const ORDER_STATUS_UNKNOWN = "UNKNOWN";

/** Trạng thái đơn sau khi parse response BE: trạng thái đã biết hoặc `ORDER_STATUS_UNKNOWN`. */
export const ORDER_READ_STATUSES = [...ORDER_STATUSES, ORDER_STATUS_UNKNOWN] as const;

/**
 * Chuyến xe xuất hàng — BE `LoadStatus`. Mọi chuyến là một xe của kế hoạch xếp xe (giao nguyên chuyến, docs 09 BR-08):
 * Planned → Assigned (đã phân xe & tài xế) → Dispatched → Completed (đã về kho), hoặc Cancelled (docs 09 §5.2, XR-2).
 * `VEHICLE_BOOKED` / `LOADING` chỉ còn ở dữ liệu cũ (migration P2 đưa VEHICLE_BOOKED về PLANNED; LOADING cũ vẫn bàn giao được).
 */
export const LOAD_STATUSES = [
  "PLANNED",
  "ASSIGNED",
  "VEHICLE_BOOKED",
  "LOADING",
  "DISPATCHED",
  "COMPLETED",
  "CANCELLED",
] as const;

export const LOAD_STATUS = {
  PLANNED: "PLANNED",
  ASSIGNED: "ASSIGNED",
  VEHICLE_BOOKED: "VEHICLE_BOOKED",
  LOADING: "LOADING",
  DISPATCHED: "DISPATCHED",
  COMPLETED: "COMPLETED",
  CANCELLED: "CANCELLED",
} as const satisfies Record<string, LoadStatus>;

/** Trạng thái chuyến lọc được trên danh sách (bỏ VEHICLE_BOOKED / LOADING — chỉ còn ở dữ liệu cũ). */
export const LOAD_FILTER_STATUSES = [
  "PLANNED",
  "ASSIGNED",
  "DISPATCHED",
  "COMPLETED",
  "CANCELLED",
] as const satisfies readonly LoadStatus[];

/** BE `LoadAssignmentResponse.action` — một lần phân xe / bỏ phân xe (docs 09 BR-49). */
export const LOAD_ASSIGNMENT_ACTIONS = ["ASSIGN", "UNASSIGN"] as const;

/**
 * BE `UnloadReasonCode` — lý do huỷ có kiểm soát sau khi đã bắt đầu xếp hàng (SCRUM-474 UNLOAD-DESIGN điểm 7,
 * docs 09 BR-14): xe hỏng, sai xe, kiện không vừa, khác. Luôn kèm ghi chú.
 */
export const UNLOAD_REASON_CODES = ["XE_HONG", "SAI_XE", "KIEN_KHONG_VUA", "KHAC"] as const;
export type UnloadReasonCode = (typeof UNLOAD_REASON_CODES)[number];

export const UNLOAD_REASON_CODE = {
  XE_HONG: "XE_HONG",
  SAI_XE: "SAI_XE",
  KIEN_KHONG_VUA: "KIEN_KHONG_VUA",
  KHAC: "KHAC",
} as const satisfies Record<string, UnloadReasonCode>;

/**
 * Mốc hành trình của chuyến (docs 09 §4.5, BR-51, BR-55; hợp đồng P4): tài xế bấm trên app — rời kho (`DEPARTED`), đã tới nơi
 * từng lô giao (`ARRIVED`, một lần mỗi lô), về kho (`RETURNED`, cùng lúc chuyến `COMPLETED`); Quản lý kho nhập thay trên web (GT-16).
 */
export const JOURNEY_MILESTONES = ["DEPARTED", "ARRIVED", "RETURNED"] as const;
export type JourneyMilestoneCode = (typeof JOURNEY_MILESTONES)[number];

/** Mốc cũ (BE #569) Quản lý kho gõ theo giờ bên vận chuyển báo — chỉ còn ở chuyến cũ, chỉ đọc (BE từ chối ghi mới). */
export const LEGACY_TRACKING_MILESTONES = ["PICKED_UP", "IN_TRANSIT"] as const;

/** Mọi mã mốc BE có thể trả trong `LoadResponse.trackingMilestones[]` (mốc mới + mốc cũ chỉ đọc). */
export const TRACKING_MILESTONES = [...JOURNEY_MILESTONES, ...LEGACY_TRACKING_MILESTONES] as const;
export type TrackingMilestoneCode = (typeof TRACKING_MILESTONES)[number];

export const TRACKING_MILESTONE = {
  DEPARTED: "DEPARTED",
  ARRIVED: "ARRIVED",
  RETURNED: "RETURNED",
  PICKED_UP: "PICKED_UP",
  IN_TRANSIT: "IN_TRANSIT",
} as const satisfies Record<string, TrackingMilestoneCode>;

/** BE `VehicleTypeRequest.kind` — loại phương tiện trong danh mục loại xe (docs 09 §3). */
export const VEHICLE_TYPE_KINDS = ["CONTAINER", "TRUCK", "PICKUP"] as const;

export const VEHICLE_TYPE_KIND = {
  CONTAINER: "CONTAINER",
  TRUCK: "TRUCK",
  PICKUP: "PICKUP",
} as const satisfies Record<string, (typeof VEHICLE_TYPE_KINDS)[number]>;

/** BE `VehicleTypeResponse.status` — loại xe ngừng dùng thì không đưa vào kế hoạch xếp xe mới. */
export const VEHICLE_TYPE_STATUSES = ["ACTIVE", "INACTIVE"] as const;

export const VEHICLE_TYPE_STATUS = {
  ACTIVE: "ACTIVE",
  INACTIVE: "INACTIVE",
} as const satisfies Record<string, (typeof VEHICLE_TYPE_STATUSES)[number]>;

/** BE `VehicleResponse.status` — xe của công ty theo kho (docs 09 BR-48, XR-1). Chỉ AVAILABLE được tính cho BR-12. */
export const VEHICLE_STATUSES = ["AVAILABLE", "MAINTENANCE", "INACTIVE"] as const;

export const VEHICLE_STATUS = {
  AVAILABLE: "AVAILABLE",
  MAINTENANCE: "MAINTENANCE",
  INACTIVE: "INACTIVE",
} as const satisfies Record<string, (typeof VEHICLE_STATUSES)[number]>;

/** BE `VehicleChangeResponse.kind` — nhật ký sửa của xe (BR-48). */
export const VEHICLE_CHANGE_KINDS = ["CREATED", "UPDATED", "STATUS", "TRANSFERRED"] as const;

/** BE `DriverResponse.status` — hồ sơ tài xế theo kho (docs 09 §3 `DriverProfile`, BR-48). */
export const DRIVER_STATUSES = ["ACTIVE", "INACTIVE"] as const;

export const DRIVER_STATUS = {
  ACTIVE: "ACTIVE",
  INACTIVE: "INACTIVE",
} as const satisfies Record<string, (typeof DRIVER_STATUSES)[number]>;

/** BE `DriverChangeResponse.kind` — nhật ký hồ sơ tài xế. */
export const DRIVER_CHANGE_KINDS = ["CREATED", "UPDATED", "STATUS", "TRANSFERRED"] as const;

/** Hạng giấy phép lái xe BE nhận (`DriverRequest.licenseClass`, CHECK của `driver_profile`). */
export const DRIVER_LICENSE_CLASSES = [
  "B",
  "C1",
  "C",
  "D1",
  "D2",
  "D",
  "BE",
  "C1E",
  "CE",
  "D1E",
  "D2E",
  "DE",
] as const;

export type ReceiptStatus = (typeof RECEIPT_STATUSES)[number];
export type ReceiptApiStatus = (typeof RECEIPT_API_STATUSES)[number];
export type ReceiptTypeApi = (typeof RECEIPT_TYPE_API)[number];
export type StockPackageApiStatus = (typeof STOCK_PACKAGE_API_STATUSES)[number];
export type StockPackageStatus = (typeof STOCK_PACKAGE_STATUS_BY_API)[StockPackageApiStatus];
export type PickStatus = (typeof PICK_STATUSES)[number];
export type PickApiStatus = (typeof PICK_API_STATUSES)[number];
export type PickLineStatus = (typeof PICK_LINE_STATUSES)[number];
export type PickLineApiStatus = (typeof PICK_LINE_API_STATUSES)[number];
export type PackStatus = (typeof PACK_STATUSES)[number];
export type PackApiStatus = (typeof PACK_API_STATUSES)[number];
export type CartonStatus = (typeof CARTON_STATUSES)[number];
export type CartonApiStatus = (typeof CARTON_API_STATUSES)[number];
export type CartonRemovalReason = (typeof CARTON_REMOVAL_REASONS)[number];
export type PickDestination = (typeof PICK_DESTINATIONS)[number];
export type ShortPickReason = (typeof SHORT_PICK_REASONS)[number];
export type ProductStatus = (typeof PRODUCT_STATUSES)[number];
export type SkuStatus = (typeof SKU_STATUSES)[number];
export type VariantStatus = (typeof VARIANT_STATUSES)[number];
export type VariantUnpublishedCause = (typeof VARIANT_UNPUBLISHED_CAUSES)[number];
export type OrderStatus = (typeof ORDER_STATUSES)[number];
export type OrderReadStatus = (typeof ORDER_READ_STATUSES)[number];

/* ── Bán hàng B2B & sản xuất (BE local integration d215f6e, chưa merge develop) ─────────── */

/**
 * Khách hàng — BE `CustomerStatus`. Nhãn theo vòng đời docs 18 §5 (handoff SCRUM-429):
 * PENDING_ACTIVATION = Pending Activation, BLOCKED = Suspended, INACTIVE = Closed.
 */
export const CUSTOMER_API_STATUSES = [
  "PENDING_ACTIVATION",
  "ACTIVE",
  "BLOCKED",
  "INACTIVE",
] as const;
export type CustomerApiStatus = (typeof CUSTOMER_API_STATUSES)[number];
export const CUSTOMER_STATUS_BY_API = {
  PENDING_ACTIVATION: "Pending Activation",
  ACTIVE: "Active",
  BLOCKED: "Suspended",
  INACTIVE: "Closed",
} as const satisfies Record<CustomerApiStatus, string>;

/** Điều khoản thanh toán — BE `CommercialTerm` / `PaymentTerm`. */
export const PAYMENT_TERMS = ["PREPAID", "DEPOSIT", "CREDIT"] as const;
export type PaymentTerm = (typeof PAYMENT_TERMS)[number];
export const PAYMENT_TERM_LABELS = {
  PREPAID: "Trả trước",
  DEPOSIT: "Đặt cọc",
  CREDIT: "Công nợ",
} as const satisfies Record<PaymentTerm, string>;
/** Quyết định B1 (2026-10-13): Sales chỉ được chọn hai điều khoản này khi tạo khách. */
export const SALES_ONBOARDING_PAYMENT_TERMS = [
  "PREPAID",
  "DEPOSIT",
] as const satisfies readonly PaymentTerm[];

/** Báo giá — BE `QuoteStatus` (SCRUM-448). EXPIRED/CANCELLED/CONVERTED là trạng thái cuối. */
export const QUOTE_API_STATUSES = [
  "DRAFT",
  "SENT",
  "CHANGES_REQUESTED",
  "ACCEPTED",
  "EXPIRED",
  "CANCELLED",
  "CONVERTED",
] as const;
export type QuoteApiStatus = (typeof QUOTE_API_STATUSES)[number];
export const QUOTE_API_STATUS = {
  DRAFT: "DRAFT",
  SENT: "SENT",
  CHANGES_REQUESTED: "CHANGES_REQUESTED",
  ACCEPTED: "ACCEPTED",
  EXPIRED: "EXPIRED",
  CANCELLED: "CANCELLED",
  CONVERTED: "CONVERTED",
} as const satisfies Record<QuoteApiStatus, QuoteApiStatus>;
export const QUOTE_STATUS_BY_API = {
  DRAFT: "Draft",
  SENT: "Sent",
  CHANGES_REQUESTED: "Changes Requested",
  ACCEPTED: "Accepted",
  EXPIRED: "Expired",
  CANCELLED: "Cancelled",
  CONVERTED: "Converted",
} as const satisfies Record<QuoteApiStatus, string>;
/** Nhãn tiếng Việt của trạng thái báo giá (plan WF-02 A1). */
export const QUOTE_STATUS_LABELS = {
  DRAFT: "Nháp",
  SENT: "Đã gửi",
  CHANGES_REQUESTED: "Yêu cầu sửa",
  ACCEPTED: "Đã chấp nhận",
  EXPIRED: "Hết hiệu lực",
  CANCELLED: "Đã huỷ",
  CONVERTED: "Đã tạo đơn",
} as const satisfies Record<QuoteApiStatus, string>;

/** Loại dòng phí trên báo giá — BE `order.api.FeeKind` (14 BR-17, BR-20). */
// Pricing plan 2026-12-03 §4: CARTON_SURCHARGE — one line per SKU the system derives from the line's surcharge per carton.
export const QUOTE_FEE_KINDS = ["PLATE_FEE", "SHIPPING_FEE", "CARTON_SURCHARGE"] as const;
export type QuoteFeeKind = (typeof QUOTE_FEE_KINDS)[number];
export const QUOTE_FEE_LABELS = {
  PLATE_FEE: "Phí khuôn / bản in",
  SHIPPING_FEE: "Phí vận chuyển",
  CARTON_SURCHARGE: "Phụ phí theo thùng",
} as const satisfies Record<QuoteFeeKind, string>;
/** BE `DistanceShippingFee.status` / `ShippingFeeDetail.status` (pricing plan 2026-12-03 §2); unknown → "UNKNOWN". */
export const DISTANCE_FEE_STATUSES = [
  "ROAD",
  "BAND_BY_HAND",
  "NO_ORIGIN",
  "NO_DESTINATION",
  "UNAVAILABLE",
  "NOTHING_ESTIMABLE",
  // ASSUMPTION (flow audit round 2 BE #5): the status BE gives when some lines are not measured (`unmeasuredSkus`).
  "INCOMPLETE",
] as const;
export type DistanceFeeStatus = (typeof DISTANCE_FEE_STATUSES)[number];
export const DISTANCE_FEE_STATUS = {
  ROAD: DISTANCE_FEE_STATUSES[0],
  BAND_BY_HAND: DISTANCE_FEE_STATUSES[1],
  NO_ORIGIN: DISTANCE_FEE_STATUSES[2],
  NO_DESTINATION: DISTANCE_FEE_STATUSES[3],
  UNAVAILABLE: DISTANCE_FEE_STATUSES[4],
  NOTHING_ESTIMABLE: DISTANCE_FEE_STATUSES[5],
  INCOMPLETE: DISTANCE_FEE_STATUSES[6],
} as const;

export const PRODUCTION_ORDER_TYPES = ["SAMPLE", "ORDER"] as const;

/**
 * Nhóm trạng thái đơn khách đọc — BE `CustomerOrders.StatusGroup` (`statusGroup` của thẻ, chi tiết và
 * dòng thời gian đơn trên cổng; docs 17 §5.2). `AWAITING_CONTRACT`
 * = `Pending Contract`, `AWAITING_STOCK` = `Awaiting Stock`; `IN_PRODUCTION` chỉ còn ở đơn cũ.
 * `RETURN_REQUESTED` (HT-1) và `PARTIALLY_RETURNED` (BE-35: đơn kết thúc bằng trả hàng mà khách còn giữ hàng) — issue #262.
 * Schema đọc khoan dung: nhóm BE thêm sau này thành `UNKNOWN` thay vì làm hỏng cả trang.
 */
export const ORDER_STATUS_GROUPS = [
  "AWAITING_CONTRACT",
  "AWAITING_PAYMENT",
  "UNDER_REVIEW",
  "CONFIRMED",
  "AWAITING_STOCK",
  "IN_PRODUCTION",
  "PREPARING",
  "SHIPPING",
  "DELIVERED",
  "RETURN_REQUESTED",
  "CANCELLED",
  "RETURNED",
  "PARTIALLY_RETURNED",
] as const;
export type OrderStatusGroup = (typeof ORDER_STATUS_GROUPS)[number];
/** Nhóm → chuỗi status-map (nhãn Việt + tone dùng chung). */
export const ORDER_STATUS_GROUP_DISPLAY = {
  AWAITING_CONTRACT: "Pending Contract",
  AWAITING_PAYMENT: "Pending Payment",
  UNDER_REVIEW: "Under Review",
  CONFIRMED: "Confirmed",
  AWAITING_STOCK: "Awaiting Stock",
  IN_PRODUCTION: "In Production",
  PREPARING: "Preparing",
  SHIPPING: "Shipping",
  DELIVERED: "Delivered",
  RETURN_REQUESTED: "Return Requested",
  CANCELLED: "Cancelled",
  RETURNED: "Returned",
  PARTIALLY_RETURNED: "Partially Returned",
} as const satisfies Record<OrderStatusGroup, string>;
export type LoadStatus = (typeof LOAD_STATUSES)[number];
export type ShipmentApiStatus = (typeof PACK_SHIPMENT_API_STATUSES)[number];

// Backend StockAdjustmentStatus (SCRUM-424); preserve wire values.
export const STOCK_ADJUSTMENT_STATUSES = [
  "PENDING_APPROVAL",
  "POSTED",
  "REJECTED",
  "WITHDRAWN",
] as const;

export const STOCK_ADJUSTMENT_STATUS = {
  PENDING_APPROVAL: "PENDING_APPROVAL",
  POSTED: "POSTED",
  REJECTED: "REJECTED",
  WITHDRAWN: "WITHDRAWN",
} as const satisfies Record<string, StockAdjustmentStatus>;

export type StockAdjustmentStatus = (typeof STOCK_ADJUSTMENT_STATUSES)[number];

/**
 * Kế hoạch xếp xe — BE `LoadPlanStatus` (SCRUM-287 PR D, docs 09 §5 "Trạng thái Kế hoạch chuyến xe"):
 * DRAFT → PLANNED → CONFIRMED → DISPATCHED, và CANCELLED. DISPATCHED / CANCELLED là trạng thái kết thúc.
 */
export const LOAD_PLAN_STATUSES = [
  "DRAFT",
  "PLANNED",
  "CONFIRMED",
  "DISPATCHED",
  "CANCELLED",
] as const;

export type LoadPlanStatus = (typeof LOAD_PLAN_STATUSES)[number];

export const LOAD_PLAN_STATUS = {
  DRAFT: "DRAFT",
  PLANNED: "PLANNED",
  CONFIRMED: "CONFIRMED",
  DISPATCHED: "DISPATCHED",
  CANCELLED: "CANCELLED",
} as const satisfies Record<string, LoadPlanStatus>;

/**
 * BE `SelectionMode` của kế hoạch (docs 09 §4.2, quyết định WF4-LP-MODES 12/11). "Ưu tiên + hàng chèn": hàng chèn tick
 * theo dòng đơn khi lập kế hoạch, mặc định là hàng chính (RTM-LPGROUP 19/11). "Chỉnh tay" là kéo thả trên mô hình 3D rồi
 * tính lại một xe ở trang kế hoạch (§4.2 bước 3), không phải giá trị chế độ gửi BE.
 */
export const LOAD_PLAN_SELECTION_MODES = [
  "SINGLE_TYPE",
  "FEWEST_VEHICLES",
  "KEEP_LINES",
  "PRIORITY_FILL",
  "OVER_CAPACITY",
] as const;

export type LoadPlanSelectionMode = (typeof LOAD_PLAN_SELECTION_MODES)[number];

export const LOAD_PLAN_SELECTION_MODE = {
  SINGLE_TYPE: "SINGLE_TYPE",
  FEWEST_VEHICLES: "FEWEST_VEHICLES",
  KEEP_LINES: "KEEP_LINES",
  PRIORITY_FILL: "PRIORITY_FILL",
  OVER_CAPACITY: "OVER_CAPACITY",
} as const satisfies Record<string, LoadPlanSelectionMode>;

/**
 * BE `LoadPlanUnplacedReason`: lý do của solver (`UnplacedReason`) cộng MANUAL — kiện người điều phối
 * tự đưa xuống khay chưa xếp (PR F5).
 */
export const LOAD_PLAN_UNPLACED_REASONS = [
  "TOO_LARGE",
  "TOO_HEAVY",
  "NO_VEHICLE_AVAILABLE",
  "NO_SPACE",
  "SEARCH_CUT_OFF",
  "MANUAL",
] as const;

export type LoadPlanUnplacedReason = (typeof LOAD_PLAN_UNPLACED_REASONS)[number];

/** Cờ của `vsEstimate.flags` (BE `LoadPlans.EstimateComparison`) — chỉ để tham khảo, không chặn thao tác. */
export const LOAD_PLAN_ESTIMATE_FLAGS = [
  "NO_ESTIMATE",
  "ESTIMATE_INCOMPLETE",
  "ESTIMATE_UNPLACED",
  "MORE_VEHICLES",
  "FEWER_VEHICLES",
  "MORE_PARCELS",
  "FEWER_PARCELS",
  "VOLUME_ABOVE",
  "WEIGHT_ABOVE",
] as const;

export type LoadPlanEstimateFlag = (typeof LOAD_PLAN_ESTIMATE_FLAGS)[number];

/**
 * BE `UserStatus` (identity/internal/domain/UserStatus.java): ACTIVE, DISABLED, LOCKED. Nguồn của zod enum,
 * bộ lọc danh sách, bảng chuyển trạng thái (`features/user-management/lifecycle.ts`) và status-map.
 */
export const USER_STATUSES = ["ACTIVE", "LOCKED", "DISABLED"] as const;

export const USER_STATUS = {
  ACTIVE: "ACTIVE",
  LOCKED: "LOCKED",
  DISABLED: "DISABLED",
} as const satisfies Record<string, (typeof USER_STATUSES)[number]>;

/* ── Module 06 — bản đồ kho (BE `com.stockflow.warehouse.internal.domain`) ── */

/** BE `WarehouseStatus` — kho ngưng thì mọi vị trí đọc là INACTIVE (docs 06 §4.2, BR-16). */
export const WAREHOUSE_STATUSES = ["ACTIVE", "INACTIVE"] as const;

export const WAREHOUSE_STATUS = {
  ACTIVE: "ACTIVE",
  INACTIVE: "INACTIVE",
} as const satisfies Record<string, (typeof WAREHOUSE_STATUSES)[number]>;

/**
 * BE `CapacityGroup.Kind` — một dòng của Bảng sức chứa dưới cấp kho (docs 06 §4.6 bước 4): zone, nhóm kệ không thuộc
 * zone, kệ, khu vực. Khu vực không có sức chứa (BR-19, chốt 2026-11-13), chỉ có Đang chiếm.
 */
export const CAPACITY_GROUP_KINDS = ["ZONE", "NO_ZONE", "SHELF", "AREA"] as const;

/** BE `LocationStatus` của kệ / bin / khu vực (docs 06 §5). `Full` không lưu — tính khi gợi ý. */
export const LOCATION_STATUSES = ["ACTIVE", "BLOCKED", "MAINTENANCE", "INACTIVE"] as const;

export const LOCATION_STATUS = {
  ACTIVE: "ACTIVE",
  BLOCKED: "BLOCKED",
  MAINTENANCE: "MAINTENANCE",
  INACTIVE: "INACTIVE",
} as const satisfies Record<string, (typeof LOCATION_STATUSES)[number]>;

/** BE `BinType` — chỉ để mô tả, chưa dùng trong gợi ý (docs 06 §5). */
export const BIN_TYPES = ["STANDARD", "PALLET", "SMALL_PARTS"] as const;

/** BE `AreaType` — mọi loại trừ NON_STORAGE là vị trí tồn kho (docs 06 BR-11). */
export const AREA_TYPES = [
  "RECEIVING",
  // Khu QC cũ gộp vào QUARANTINE, khu đóng gói PACKING gộp vào DISPATCH (BE AreaType; docs 06 BR-22)
  "QUARANTINE",
  "DISPATCH",
  // BE `AreaType.STAGING` — khu chờ xuất (docs 06 §4.5, BR-18): thiếu thì layout có khu này parse lỗi, mất cả bản đồ
  "STAGING",
  "OVERFLOW",
  "PRODUCTION",
  "NON_STORAGE",
] as const;

export const AREA_TYPE = {
  NON_STORAGE: "NON_STORAGE",
} as const satisfies Record<string, (typeof AREA_TYPES)[number]>;

/** BE `BoundaryType` — tường không có trạng thái, cửa có OPEN / CLOSED. */
export const BOUNDARY_TYPES = ["WALL", "DOOR"] as const;

export const BOUNDARY_TYPE = {
  WALL: "WALL",
  DOOR: "DOOR",
} as const satisfies Record<string, (typeof BOUNDARY_TYPES)[number]>;

export const DOOR_STATUSES = ["OPEN", "CLOSED"] as const;

/** BE `BinNamingScheme` — kiểu đặt mã khi tự sinh bin (docs 06 §5, BR-14). */
export const BIN_NAMING_SCHEMES = ["SEQUENTIAL", "ROW_LETTER_COLUMN"] as const;

/** BE `MapUnit` — chỉ mét (docs 06 §5); không đổi sau khi tạo kho (BR-13). */
export const MAP_UNITS = ["M"] as const;

/**
 * BE `CancellationRequestStatus` — yêu cầu huỷ của khách (docs 17 §5.4): PENDING → APPROVED | REJECTED | EXPIRED. Hiển thị
 * theo docs là `Pending` / `Approved` / `Rejected` / `Expired` (xem `CANCELLATION_REQUEST_STATUS_DISPLAY`).
 */
export const CANCELLATION_REQUEST_STATUSES = [
  "PENDING",
  "APPROVED",
  "REJECTED",
  "EXPIRED",
] as const;

// PriceCheckResponses / FreightDistancePolicyResponses (pricing plan 2026-12-03).
export const PRICE_CHECK_VERDICTS = [
  "WITHIN",
  "BELOW_FLOOR",
  "NO_REFERENCE",
  "NOT_PRICED",
] as const;
export const PRICE_REFERENCE_SOURCES = ["CUSTOMER_PRICE", "STANDARD_PRICE"] as const;
export const FREIGHT_DISTANCE_STATUSES = [
  "ROAD",
  "NO_ORIGIN",
  "NO_DESTINATION",
  "UNAVAILABLE",
] as const;
export const PLATE_CHANGE_ACTIONS = ["CREATE", "UPDATE", "DELETE"] as const;
export const PRICE_CHECK_VERDICT = {
  WITHIN: PRICE_CHECK_VERDICTS[0],
  BELOW_FLOOR: PRICE_CHECK_VERDICTS[1],
  NO_REFERENCE: PRICE_CHECK_VERDICTS[2],
  NOT_PRICED: PRICE_CHECK_VERDICTS[3],
} as const;
export const PRICE_REFERENCE_SOURCE = {
  CUSTOMER_PRICE: PRICE_REFERENCE_SOURCES[0],
  STANDARD_PRICE: PRICE_REFERENCE_SOURCES[1],
} as const;
export const FREIGHT_DISTANCE_STATUS = {
  ROAD: FREIGHT_DISTANCE_STATUSES[0],
  NO_ORIGIN: FREIGHT_DISTANCE_STATUSES[1],
  NO_DESTINATION: FREIGHT_DISTANCE_STATUSES[2],
  UNAVAILABLE: FREIGHT_DISTANCE_STATUSES[3],
} as const;
export const PLATE_CHANGE_ACTION = {
  CREATE: PLATE_CHANGE_ACTIONS[0],
  UPDATE: PLATE_CHANGE_ACTIONS[1],
  DELETE: PLATE_CHANGE_ACTIONS[2],
} as const;
// Flow audit 2026-12-03 §2, §3.2, §5 (BE QuoteResponse.revisionCause, DesignProjectQuoteRequestResponse.AlreadyOn).
export const QUOTE_REVISION_CAUSES = ["CUSTOMER_CHANGES", "SALES_WITHDRAWN"] as const;
export type QuoteRevisionCause = (typeof QUOTE_REVISION_CAUSES)[number];
export const QUOTE_REVISION_CAUSE = {
  CUSTOMER_CHANGES: QUOTE_REVISION_CAUSES[0],
  SALES_WITHDRAWN: QUOTE_REVISION_CAUSES[1],
} as const;
export const QUOTE_ALREADY_ON_PLACES = [
  "REQUEST",
  "QUOTE",
  "SUPPLEMENT",
  "SIGNED_CONTRACT",
] as const;
export type QuoteAlreadyOnPlace = (typeof QUOTE_ALREADY_ON_PLACES)[number];

/** OrderResponse.status: backend wire values, preserved verbatim. */
export const BACKEND_ORDER_STATUSES = [
  "DRAFT",
  "PENDING_CONTRACT",
  "PENDING_PAYMENT",
  "CONFIRMED",
  "AWAITING_STOCK",
  "IN_PRODUCTION",
  "READY_TO_FULFILL",
  "PICKING",
  "PARTIALLY_FULFILLED",
  "PACKED",
  "ON_HOLD",
  "SHIPPED",
  "DELIVERY_FAILED",
  "DELIVERED",
  "RETURN_REQUESTED",
  "RETURNED",
  "REFUNDED",
  "PARTIALLY_REFUNDED",
  "COMPLETED",
  "CANCELLED",
  "CLOSED",
] as const;
