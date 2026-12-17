/**
 * TEMPORARY — what belongs in the shared files P0 owns (`constants/routes.ts`, `permissions.ts`, `statuses.ts`,
 * `storage-keys.ts`, nav, `lib/api/mock-adapter.ts`). Kept here so this package does not edit them before P0 lands;
 * move each block to its shared file then delete this file.
 *
 * Mock registration needed in `src/lib/api/mock-adapter.ts` (next to the other dynamic imports):
 *   import("./mock-routes-plate-sets").then((m) => m.registerPlateSetMockRoutes()),
 */

// ---- routes.ts → ADMIN_ROUTES.plateSets ----------------------------------------------------------------------------

/** Same path the BE inbox links to (`PlateNotificationListener.PLATES_LINK`). */
export const PLATE_SET_ROUTES = {
  list: "/admin/plate-sets",
  detail: (id: string) => `/admin/plate-sets/${encodeURIComponent(id)}`,
} as const;

/** Route of a production order (the existing `ADMIN_ROUTES.productionOrders.detail`, repeated so this file stands alone). */
export const productionOrderHref = (id: string) =>
  `/admin/production-orders/${encodeURIComponent(id)}`;

// ---- permissions.ts → PLATE_SET_PERMISSIONS ------------------------------------------------------------------------

/** BE resource `production-plate-sets` (V20270420000400): SM, KT read; ĐP, AD read + update. */
export const PLATE_SET_PERMISSIONS = {
  viewPage: "production-plate-sets:VIEW_PAGE",
  read: "production-plate-sets:READ",
  update: "production-plate-sets:UPDATE",
} as const;

// ---- statuses.ts → enums, labels, tones -----------------------------------------------------------------------------

export type PlateTone = "neutral" | "warning" | "positive" | "danger";

/** BE `PlateSetStatus`. */
export const PLATE_SET_STATUSES = ["NOT_MADE", "IN_USE", "RETIRED"] as const;
/** List filter: the BE's `status` param also takes EXPIRED (IN_USE past its keep-until). */
export const PLATE_SET_FILTER_STATUSES = ["NOT_MADE", "IN_USE", "EXPIRED", "RETIRED"] as const;
export type PlateSetDisplayStatus = (typeof PLATE_SET_FILTER_STATUSES)[number];

export const PLATE_SET_STATUS_LABELS: Record<PlateSetDisplayStatus, string> = {
  NOT_MADE: "Chưa làm",
  IN_USE: "Đang dùng",
  EXPIRED: "Hết hạn",
  RETIRED: "Ngưng dùng",
};
export const PLATE_SET_STATUS_TONES: Record<PlateSetDisplayStatus, PlateTone> = {
  NOT_MADE: "neutral",
  IN_USE: "positive",
  EXPIRED: "warning",
  RETIRED: "danger",
};

/** BE `PlateSetCause`. */
export const PLATE_SET_CAUSES = [
  "NEW_DESIGN",
  "PARTIAL",
  "PER_RUN",
  "REMAKE_EXPIRED",
  "REMAKE_WORN",
  "REMAKE_WORKSHOP",
  "REMAKE_PRODUCER",
  "BACKFILL",
] as const;
export type PlateSetCause = (typeof PLATE_SET_CAUSES)[number];
export const PLATE_SET_CAUSE_LABELS: Record<PlateSetCause, string> = {
  NEW_DESIGN: "Thiết kế mới",
  PARTIAL: "Làm một phần",
  PER_RUN: "Mỗi lần in",
  REMAKE_EXPIRED: "Làm lại do hết hạn",
  REMAKE_WORN: "Làm lại do mòn",
  REMAKE_WORKSHOP: "Làm lại do nhà in",
  REMAKE_PRODUCER: "Làm mới ở nhà in khác",
  BACKFILL: "Nhập bù",
};
/** Who pays a full set or a remake, by cause (`PlateSetService.fullSet`: WORN → the customer, WORKSHOP → the company). */
export const PLATE_PAYER_LABELS: Record<"REMAKE_WORN" | "REMAKE_WORKSHOP", string> = {
  REMAKE_WORN: "Khách trả",
  REMAKE_WORKSHOP: "Công ty chịu",
};

/** BE `PlateRetiredKind`; only the first three are chosen by a person. */
export const PLATE_RETIRED_KINDS = [
  "WORN",
  "DAMAGED_OR_LOST_BY_WORKSHOP",
  "OTHER",
  "REPLACED",
  "SKU_RETIRED",
] as const;
export const PLATE_RETIRE_CHOICES = ["WORN", "DAMAGED_OR_LOST_BY_WORKSHOP", "OTHER"] as const;
export type PlateRetiredKind = (typeof PLATE_RETIRED_KINDS)[number];
export const PLATE_RETIRED_KIND_LABELS: Record<PlateRetiredKind, string> = {
  WORN: "Mòn",
  DAMAGED_OR_LOST_BY_WORKSHOP: "Nhà in làm hỏng / mất",
  OTHER: "Lý do khác",
  REPLACED: "Đã thay bằng bộ mới",
  SKU_RETIRED: "Mã hàng ngưng bán",
};

/** BE `PlateFeeState`. */
export const PLATE_FEE_STATES = ["NONE", "OWED", "CARRIED", "BORNE"] as const;
export type PlateFeeState = (typeof PLATE_FEE_STATES)[number];
export const PLATE_FEE_STATE_LABELS: Record<PlateFeeState, string> = {
  NONE: "Không thu",
  OWED: "Chưa thu",
  CARRIED: "Đã tính vào đơn",
  BORNE: "Công ty chịu",
};
export const PLATE_FEE_STATE_TONES: Record<PlateFeeState, PlateTone> = {
  NONE: "neutral",
  OWED: "warning",
  CARRIED: "positive",
  BORNE: "neutral",
};

/** BE `PlateSetChangeAction`. */
export const PLATE_CHANGE_ACTIONS = [
  "CREATED",
  "COST_CORRECTED",
  "MADE",
  "EXTENDED",
  "TRANSFERRED",
  "RETIRED",
  "SKU_ADDED",
  "FEE_RECORDED",
  "FEE_RELEASED",
  "BASE_ADOPTED",
] as const;
export type PlateChangeAction = (typeof PLATE_CHANGE_ACTIONS)[number];
export const PLATE_CHANGE_ACTION_LABELS: Record<PlateChangeAction, string> = {
  CREATED: "Tạo bộ",
  COST_CORRECTED: "Sửa chi phí",
  MADE: "Làm khuôn",
  EXTENDED: "Gia hạn",
  TRANSFERRED: "Chuyển nơi giữ",
  RETIRED: "Ngưng dùng",
  SKU_ADDED: "Thêm mã hàng",
  FEE_RECORDED: "Ghi tiền khuôn",
  FEE_RELEASED: "Bỏ tiền khuôn",
  BASE_ADOPTED: "Nhận bộ gốc",
};

/** BE `PlateReuse`. */
export const PLATE_REUSES = ["PER_RUN", "REUSABLE"] as const;

/** BE `ProductionOrderService.PlateAction` (`LineEditRequest.plateAction`). */
export const PLATE_ACTIONS = ["TRANSFER", "NEW_AT_PRODUCER"] as const;
export type PlateAction = (typeof PLATE_ACTIONS)[number];
export const PLATE_ACTION_LABELS: Record<PlateAction, string> = {
  TRANSFER: "Chuyển khuôn sang",
  NEW_AT_PRODUCER: "Làm khuôn mới (công ty chịu)",
};

// ---- storage-keys.ts ---------------------------------------------------------------------------------------------

export const PLATE_SET_STORAGE_KEYS = {
  listConfig: "stockflow:admin:plate-sets:config",
  listColumns: "stockflow:admin:plate-sets:columns",
} as const;

// ---- query-roots.ts → SHARED_QUERY_ROOTS.plateSets -----------------------------------------------------------------

/** = BE resource; production-order detail shows a line's plate, so an action here also refreshes production orders. */
export const PLATE_SET_QUERY_ROOT = "production-plate-sets";
