import { SHARED_QUERY_ROOTS } from "./query-roots";

/**
 * Cất hàng (docs 05). Hợp đồng chép từ BE develop `PutawayController` (`/api/v1/putaway-tasks`) và
 * `PutawayTripController` (`/api/v1/putaway-trips`). Một nhiệm vụ = một thùng LPN, cất nguyên thùng vào một bin
 * (BR-08) — không bao giờ nhập số lượng.
 */
export const PUTAWAY_API = {
  /** Phiếu cất hàng: PDF A4 liệt kê thùng (QR + chữ + Code 128 của LPN, SKU, lô, SL/thùng, ô tick đã quét). */
  lpnList: "/inventory/stock-packages/lpn-list",
  tasks: "/putaway-tasks",
  task: (id: string) => `/putaway-tasks/${encodeURIComponent(id)}`,
  confirmation: (id: string) => `/putaway-tasks/${encodeURIComponent(id)}/confirmations`,
  trips: "/putaway-trips",
  currentTrip: "/putaway-trips/current",
  trip: (id: string) => `/putaway-trips/${encodeURIComponent(id)}`,
  tripCartons: (id: string) => `/putaway-trips/${encodeURIComponent(id)}/cartons`,
  tripCarton: (id: string, lpn: string) =>
    `/putaway-trips/${encodeURIComponent(id)}/cartons/${encodeURIComponent(lpn)}`,
  departure: (id: string) => `/putaway-trips/${encodeURIComponent(id)}/departure`,
  placements: (id: string) => `/putaway-trips/${encodeURIComponent(id)}/placements`,
  reassignment: (id: string, lpn: string) =>
    `/putaway-trips/${encodeURIComponent(id)}/cartons/${encodeURIComponent(lpn)}/reassignment`,
  closure: (id: string) => `/putaway-trips/${encodeURIComponent(id)}/closure`,
  forcedClosure: (id: string) => `/putaway-trips/${encodeURIComponent(id)}/forced-closure`,
  // WF-05 giao lại (chốt 2026-12-02): đơn ON_HOLD có thùng hoàn về chờ ở khu xuất hàng; ô kệ chọn được cho từng thùng
  heldOrders: "/putaway-trips/held-orders",
  binOptions: (id: string) => `/putaway-trips/${encodeURIComponent(id)}/bin-options`,
  assignment: (id: string, lpn: string) =>
    `/putaway-trips/${encodeURIComponent(id)}/cartons/${encodeURIComponent(lpn)}/assignment`,
} as const;

// Trạng thái thùng của đơn tạm giữ với chuyến đang xếp (BE `PutawayTripService.HeldCartonView.state`).
export const HELD_CARTON_STATES = ["ELIGIBLE", "ON_THIS_TRIP", "ON_ANOTHER_TRIP"] as const;
export const HELD_CARTON_STATE = {
  ELIGIBLE: "ELIGIBLE",
  ON_THIS_TRIP: "ON_THIS_TRIP",
  ON_ANOTHER_TRIP: "ON_ANOTHER_TRIP",
} as const satisfies Record<string, (typeof HELD_CARTON_STATES)[number]>;

export const PUTAWAY_QUERY_KEYS = {
  all: "putaway-tasks",
  trips: "putaway-trips",
  // Cất xong ghi tồn khả dụng (docs 05 BR-12) và có thể đóng phiếu nhập (§4.4 bước 9)
  stock: SHARED_QUERY_ROOTS.inventoryStock,
  receipts: "goods-receipts",
} as const;

// BE PutawayStatus; docs 05 §5 (Pending → Done; Cancelled dành sẵn). IN_PROGRESS chỉ còn trên task lẻ cũ.
export const PUTAWAY_TASK_STATUSES = ["PENDING", "IN_PROGRESS", "DONE", "CANCELLED"] as const;
export const PUTAWAY_TASK_STATUS = {
  PENDING: "PENDING",
  IN_PROGRESS: "IN_PROGRESS",
  DONE: "DONE",
  CANCELLED: "CANCELLED",
} as const satisfies Record<string, (typeof PUTAWAY_TASK_STATUSES)[number]>;

// BE PutawayTripStatus; docs 05 §5 (Loading → In Progress → Completed; Loading / In Progress → Closed).
export const PUTAWAY_TRIP_STATUSES = ["LOADING", "IN_PROGRESS", "COMPLETED", "CLOSED"] as const;
export const PUTAWAY_TRIP_STATUS = {
  LOADING: "LOADING",
  IN_PROGRESS: "IN_PROGRESS",
  COMPLETED: "COMPLETED",
  CLOSED: "CLOSED",
} as const satisfies Record<string, (typeof PUTAWAY_TRIP_STATUSES)[number]>;

// BE PutawayTripItemStatus — thùng trên xe: còn trên xe / đã cất / trả về hàng chờ (chuyến đóng sớm).
export const PUTAWAY_TRIP_ITEM_STATUSES = ["ON_CART", "PLACED", "RETURNED"] as const;
export const PUTAWAY_TRIP_ITEM_STATUS = {
  ON_CART: "ON_CART",
  PLACED: "PLACED",
  RETURNED: "RETURNED",
} as const satisfies Record<string, (typeof PUTAWAY_TRIP_ITEM_STATUSES)[number]>;

// BE PutawayTask.source; docs 05 BR-01. CARRIER_RETURN (WF-05 giao lại, chốt 2026-12-02): thùng hãng hoàn về vì lý
// do Sale quyết định, nằm ở khu xuất hàng ban đầu — cất lên kệ là tuỳ chọn.
export const PUTAWAY_SOURCES = ["RECEIPT", "QUARANTINE_RELEASE", "CARRIER_RETURN"] as const;
export const PUTAWAY_SOURCE = {
  RECEIPT: "RECEIPT",
  QUARANTINE_RELEASE: "QUARANTINE_RELEASE",
  CARRIER_RETURN: "CARRIER_RETURN",
} as const satisfies Record<string, (typeof PUTAWAY_SOURCES)[number]>;

// BE PutawaySuggestionResponse.reason; docs 05 §4.3 / BR-05 — nhóm xếp hạng, nhóm đầu tốt nhất.
export const PUTAWAY_SUGGESTION_REASONS = ["SAME_LOT", "EMPTY", "SAME_SKU", "OTHER_SKU"] as const;

export const PUTAWAY_LIMITS = {
  // BE Pages.MAX_PAGE_SIZE — BE không có tìm kiếm / sắp xếp, màn lọc trên trang này
  pageSize: 200,
  // BE PutawayConfirmRequest: lpn @Size(max = 30), locationCode @Size(max = 64)
  lpnMax: 30,
  codeMax: 64,
  // Docs 05 §4.3: tối đa 10 bin gợi ý
  maxSuggestions: 10,
  // Bảng thùng trên xe của một chuyến (bảng phụ trong thẻ chi tiết)
  cartPageSize: 20,
  searchDebounceMs: 300,
} as const;

// Cột bảng "Đơn hàng đang tạm giữ" trên màn lập chuyến (WF-05 giao lại).
export const HELD_ORDER_COLUMNS = {
  ORDER: "order",
  STATUS: "status",
  ELIGIBLE: "eligible",
  LOCATION: "location",
  ACTIONS: "actions",
} as const;

// Trạng thái hiển thị của dòng LPN trên màn thực hiện cất → mã trạng thái mang đúng tone của `lib/status-map`.
export const PUTAWAY_ROW_STATE_TONE = {
  WAITING: "ON_CART",
  PROCESSING: "IN_PROGRESS",
  PLACED: "PLACED",
  FAILED: "FAILED",
  RETURNED: "RETURNED",
} as const;
