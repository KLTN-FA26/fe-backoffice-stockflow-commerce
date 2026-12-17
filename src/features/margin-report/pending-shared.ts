/**
 * TEMPORARY — what this package needs from the shared constants P0 owns (`constants/routes.ts`, `permissions.ts`,
 * `storage-keys.ts`). Swap each export for P0's constant once P0 has landed, then delete this file.
 *
 * Values are the BE's own (origin/develop): route = `MarginReportController` `@PermissionResource(route)`, permission codes
 * = seed `V20270420000400__identity_margin_permissions.sql` (`reporting-margins` VIEW_PAGE + READ: SALES_MANAGER,
 * ACCOUNTANT, SYSTEM_ADMIN), enums = `order/api/QuoteMargins.java` (`Basis`, `Zone`, `RowKind`).
 *
 * Mock routes: `src/lib/api/mock-routes-margin-report.ts` — the shared `mock-adapter.ts` needs one entry in its route
 * list, `import("./mock-routes-margin-report")` → `registerMarginReportMockRoutes()`.
 */

/** → `ADMIN_ROUTES.reports.margins`. */
export const MARGIN_REPORT_ROUTE = "/admin/reports/margins";

/** → `REPORTING_MARGINS_PERMISSIONS` in `constants/permissions.ts`. */
export const MARGIN_REPORT_PERMISSIONS = {
  viewPage: "reporting-margins:VIEW_PAGE",
  read: "reporting-margins:READ",
} as const;

/** → `STORAGE_KEYS.adminMarginReportConfig` (rows per page, like every report). */
export const MARGIN_REPORT_STORAGE_KEY = "stockflow:admin:reports:margins:config";

/** BE `QuoteMargins.Basis`. */
export const MARGIN_BASES = ["QUOTES", "ORDERS"] as const;
export type MarginBasis = (typeof MARGIN_BASES)[number];

/** BE `QuoteMargins.Zone` (BR-Q10 `ordering.price_zone_of`), best first. */
export const MARGIN_ZONES = [
  "AT_OR_ABOVE_SUGGESTED",
  "DISCRETION",
  "BELOW_FLOOR",
  "BELOW_COST",
] as const;
export type MarginZone = (typeof MARGIN_ZONES)[number];

export const MARGIN_ZONE_LABELS = {
  AT_OR_ABOVE_SUGGESTED: "Từ giá đề xuất",
  DISCRETION: "Trong khung",
  BELOW_FLOOR: "Dưới sàn",
  BELOW_COST: "Dưới giá vốn",
} as const satisfies Record<MarginZone, string>;

/** `StatusTag` tone of a zone. */
export const MARGIN_ZONE_TONES = {
  AT_OR_ABOVE_SUGGESTED: "positive",
  DISCRETION: "neutral",
  BELOW_FLOOR: "warning",
  BELOW_COST: "danger",
} as const satisfies Record<MarginZone, "positive" | "neutral" | "warning" | "danger">;

/** BE `QuoteMargins.RowKind`. */
export const MARGIN_ROW_KINDS = ["STANDARD", "SUPPLEMENT", "PLATE"] as const;
export type MarginRowKind = (typeof MARGIN_ROW_KINDS)[number];
