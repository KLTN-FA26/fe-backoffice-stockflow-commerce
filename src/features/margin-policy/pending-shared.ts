/**
 * TEMPORARY (quote round, package P4): values that belong in files P0 owns (`constants/routes.ts`,
 * `constants/permissions.ts`, `constants/statuses.ts`, `lib/api/mock-adapter.ts`). Kept here until P0 lands, then
 * swapped for P0's constants and this file deleted. Every value is the BE's own:
 * - route: `MarginPolicyController` `@PermissionResource(route = "/admin/margin-policy")`;
 * - permissions: seed `V20270420000400__identity_margin_permissions.sql` (VIEW_PAGE, READ: SM, KT, ĐP, AD; UPDATE: SM, AD);
 * - layers: `order/internal/domain/MarginLayer.java`; zones: `PriceZone.java`;
 * - shapes / statuses: `product/api/PrintProductTypeSummary.java` (CUP | BAG, ACTIVE | INACTIVE).
 *
 * The shared mock adapter needs one entry once P0 lands: `import("./mock-routes-margin-policy")` in `routesReady`
 * and `registerMarginPolicyMockRoutes()` with the other registrations.
 */

export const MARGIN_POLICY_ROUTE = "/admin/margin-policy";

export const MARGIN_POLICY_PERMISSIONS = {
  viewPage: "sales-margin-policies:VIEW_PAGE",
  read: "sales-margin-policies:READ",
  update: "sales-margin-policies:UPDATE",
} as const;

export const MARGIN_LAYERS = ["DEFAULT", "PRODUCT_TYPE", "SKU"] as const;
export const MARGIN_LAYER_LABELS = {
  DEFAULT: "Công ty",
  PRODUCT_TYPE: "Loại sản phẩm",
  SKU: "Mã SKU",
} as const satisfies Record<(typeof MARGIN_LAYERS)[number], string>;

export const PRICE_ZONES = [
  "AT_OR_ABOVE_SUGGESTED",
  "DISCRETION",
  "BELOW_FLOOR",
  "BELOW_COST",
] as const;
export const PRICE_ZONE_LABELS = {
  AT_OR_ABOVE_SUGGESTED: "Từ giá đề xuất",
  DISCRETION: "Sale tự quyết",
  BELOW_FLOOR: "Dưới sàn",
  BELOW_COST: "Dưới giá vốn",
} as const satisfies Record<(typeof PRICE_ZONES)[number], string>;
export const PRICE_ZONE_TONES = {
  AT_OR_ABOVE_SUGGESTED: "positive",
  DISCRETION: "neutral",
  BELOW_FLOOR: "warning",
  BELOW_COST: "danger",
} as const satisfies Record<
  (typeof PRICE_ZONES)[number],
  "positive" | "neutral" | "warning" | "danger"
>;

export const PRINT_PRODUCT_SHAPES = ["CUP", "BAG"] as const;
export const PRINT_PRODUCT_SHAPE_LABELS = {
  CUP: "Ly",
  BAG: "Túi",
} as const satisfies Record<(typeof PRINT_PRODUCT_SHAPES)[number], string>;

export const PRINT_PRODUCT_TYPE_STATUSES = ["ACTIVE", "INACTIVE"] as const;
export const PRINT_PRODUCT_TYPE_STATUS_LABELS = {
  ACTIVE: "Đang dùng",
  INACTIVE: "Ngừng dùng",
} as const satisfies Record<(typeof PRINT_PRODUCT_TYPE_STATUSES)[number], string>;
