/**
 * TEMPORARY — what this package needs from the shared files P0 owns (`constants/routes.ts`, `constants/permissions.ts`,
 * `constants/statuses.ts`, `constants/storage-keys.ts`, `lib/api/mock-adapter.ts`). Swapped for P0's constants once P0
 * lands; every value is the BE's own (`origin/develop` d42c808a0), never retyped elsewhere in the feature.
 */

/** Routes = the `route` of `@PermissionResource` and the links of `CostNotificationListener` (QUEUE_LINK, SHEETS_LINK). */
export const COST_ROUTES = {
  sheets: "/admin/cost-sheets",
  sheet: (id: string) => `/admin/cost-sheets/${encodeURIComponent(id)}`,
  requests: "/admin/cost-requests",
  /** FE-own sub page: every SKU of one quote request (`GET /cost-requests/by-quote-request/{id}`). */
  quoteRequest: (id: string) => `/admin/cost-requests/quote-requests/${encodeURIComponent(id)}`,
} as const;

/**
 * Seed V20270420000400. `sales-cost-sheets`: VIEW_PAGE / READ Sales Manager, Accountant, Production Coordinator, admin;
 * CREATE Accountant, admin — never Sales Staff (a floor gives the cost away). `sales-margin-policies:UPDATE`: Sales
 * Manager, admin. `sales-cost-requests` (no VIEW_PAGE): READ Sales Staff, Sales Manager, Accountant, admin; CREATE /
 * UPDATE Sales Staff, Sales Manager, admin.
 */
export const COST_PERMISSIONS = {
  sheetsViewPage: "sales-cost-sheets:VIEW_PAGE",
  sheetsRead: "sales-cost-sheets:READ",
  sheetsCreate: "sales-cost-sheets:CREATE",
  marginUpdate: "sales-margin-policies:UPDATE",
  requestsRead: "sales-cost-requests:READ",
  requestsCreate: "sales-cost-requests:CREATE",
  requestsUpdate: "sales-cost-requests:UPDATE",
} as const;

/** BE `CostSheetService.State`. The list never returns SUPERSEDED (`list` answers an empty page), so it is no filter. */
export const COST_SHEET_STATES = ["VALID", "EXPIRED", "SUPERSEDED"] as const;
export const COST_SHEET_LIST_STATES = ["VALID", "EXPIRED"] as const;
/** BE `CostSheet.Origin`. */
export const COST_SHEET_ORIGINS = ["ENTERED", "EXTENDED", "COPIED_FROM_PARENT"] as const;
/** BE `CostSheet.Status`. */
export const COST_SHEET_STATUSES = ["ACTIVE", "SUPERSEDED"] as const;
/** BE `MarginLayer`. */
export const MARGIN_LAYERS = ["DEFAULT", "PRODUCT_TYPE", "SKU"] as const;
/** BE `CostRequest.Status`, `CancelKind`, `SourceKind`. */
export const COST_REQUEST_STATUSES = ["OPEN", "FULFILLED", "CANCELLED"] as const;
export const COST_REQUEST_CANCEL_KINDS = ["BY_SALES", "REQUEST_CLOSED", "SKU_RETIRED"] as const;
export const COST_REQUEST_SOURCE_KINDS = [
  "QUOTE_REQUEST",
  "SALES_ASK",
  "REQUOTE",
  "MERGE_ASK",
] as const;
/** BE `PlateSetStatus`, `PrintComparison.Difference`. */
export const PLATE_SET_STATUSES = ["NOT_MADE", "IN_USE", "RETIRED"] as const;
export const PRINT_DIFFERENCES = [
  "METHOD",
  "LAYOUT",
  "COLOUR_COUNT",
  "PLATE_COUNT",
  "INKS",
] as const;

/**
 * Labels + the status-map key whose tone fits (StatusDot reads its tone from the key, the label is ours): in force
 * positive, waiting info, done positive, ended muted.
 */
export const COST_SHEET_STATE_BADGE = {
  VALID: { tone: "Active", label: "Còn hạn" },
  EXPIRED: { tone: "Expired", label: "Hết hạn" },
  SUPERSEDED: { tone: "Superseded", label: "Đã thay" },
} as const;
export const COST_REQUEST_STATUS_BADGE = {
  OPEN: { tone: "In Progress", label: "Chờ giá vốn" },
  FULFILLED: { tone: "Completed", label: "Đã có giá" },
  CANCELLED: { tone: "Withdrawn", label: "Đã huỷ" },
} as const;

export const COST_SHEET_ORIGIN_LABELS = {
  ENTERED: "Nhập tay",
  EXTENDED: "Gia hạn",
  COPIED_FROM_PARENT: "Chép từ mã cũ",
} as const;
export const MARGIN_LAYER_LABELS = {
  DEFAULT: "Mặc định",
  PRODUCT_TYPE: "Loại sản phẩm",
  SKU: "Khung riêng",
} as const;
export const COST_REQUEST_CANCEL_KIND_LABELS = {
  BY_SALES: "Sale huỷ",
  REQUEST_CLOSED: "Yêu cầu đã đóng",
  SKU_RETIRED: "Mã ngừng dùng",
} as const;
export const COST_REQUEST_SOURCE_LABELS = {
  QUOTE_REQUEST: "Yêu cầu báo giá",
  SALES_ASK: "Sale xin",
  REQUOTE: "Báo giá lại",
  MERGE_ASK: "Gộp yêu cầu",
} as const;
export const PLATE_SET_STATUS_LABELS = {
  NOT_MADE: "Chưa làm",
  IN_USE: "Đang dùng",
  RETIRED: "Đã bỏ",
} as const;
export const PRINT_DIFFERENCE_LABELS = {
  METHOD: "Cách in",
  LAYOUT: "Bố cục",
  COLOUR_COUNT: "Số màu",
  PLATE_COUNT: "Số khuôn",
  INKS: "Màu mực",
} as const;

/** Column / page-size preferences (usePageConfig, localStorage — never filters). */
export const COST_STORAGE_KEYS = {
  sheetsList: "stockflow:admin:cost-sheets:config",
  sheetsColumns: "stockflow:admin:cost-sheets:columns",
  requestsList: "stockflow:admin:cost-requests:config",
} as const;

/*
 * Mock registration P0 must add to `lib/api/mock-adapter.ts` `activateMockAdapter()`:
 *   import("./mock-routes-cost-pricing")  →  { registerCostPricingMockRoutes }  →  registerCostPricingMockRoutes();
 */
