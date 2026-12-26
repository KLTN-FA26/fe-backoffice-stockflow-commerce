// BE MarginPolicyController (ADR-0021; THIET-KE k.1b): base path /api/v1/pricing-settings/margins.
export const MARGIN_POLICY_API = {
  policy: "/pricing-settings/margins",
  defaults: "/pricing-settings/margins/default",
  productType: (typeId: string) => `/pricing-settings/margins/product-types/${typeId}`,
  impact: "/pricing-settings/margins/impact",
  changes: "/pricing-settings/margins/changes",
} as const;

/**
 * Bounds of the BE domain, which answers MARGIN_POLICY_INVALID past them: `MarginPair` (0 <= min <= target <= 1000,
 * two decimals), `PricingPolicy` (price step one of PRICE_STEPS; validity 1..365 days; notice 1..60 days; due hours
 * 1..240), and every note column `varchar(500)`.
 */
export const MARGIN_POLICY_LIMITS = {
  percentMax: 1000,
  percentDecimals: 2,
  validityDaysMax: 365,
  noticeDaysMax: 60,
  dueHoursMax: 240,
  note: 500,
  /** `MarginPolicyService.IMPACT_QUOTES_SHOWN`: the preview lists at most this many quotes. */
  impactQuotesShown: 50,
} as const;

/** `PricingPolicy.PRICE_STEPS` (`ck_pricing_policy_price_step`), VND. */
export const MARGIN_PRICE_STEPS = [1, 10, 50, 100, 500, 1000] as const;

/** `PricingPolicy.Field`, the names of `margin_policy_change.field`. */
export const MARGIN_CHANGE_FIELDS = [
  "MARKUP",
  "SUGGESTED_PRICE_STEP",
  "COST_VALIDITY_DAYS",
  "COST_EXPIRY_NOTICE_DAYS",
  "COST_DIGEST_TIME",
  "COST_REQUEST_DUE_HOURS",
  "PRICE_REVIEW_DUE_HOURS",
] as const;

export const MARGIN_POLICY_KEYS = {
  root: "margin-policy",
  policy: "policy",
  changes: "changes",
} as const;

export const MARGIN_POLICY_PAGES = {
  types: "marginTypePage",
  history: "marginHistoryPage",
  impact: "marginImpactPage",
} as const;

/** URL params of the history's filters (BE `GET .../changes` `layer`, `from`, `to`). */
export const MARGIN_HISTORY_FILTERS = {
  layer: "marginLayer",
  from: "marginFrom",
  to: "marginTo",
} as const;

export const MARGIN_POLICY_COLUMNS = {
  name: "name",
  shape: "shape",
  status: "status",
  min: "min",
  target: "target",
  actions: "actions",
  changedAt: "changedAt",
  changedBy: "changedBy",
  layer: "layer",
  subject: "subject",
  field: "field",
  before: "before",
  after: "after",
  note: "note",
  quote: "quote",
  customer: "customer",
  sales: "sales",
  sku: "sku",
  cartons: "cartons",
  unitPrice: "unitPrice",
  zone: "zone",
  floor: "floor",
  suggested: "suggested",
} as const;

/** BE `product.api.PrintProductTypeSummary.shape` (not in the quote round's shared constants). */
export const PRINT_PRODUCT_SHAPES = ["CUP", "BAG", "BOX"] as const;
/** BE `PrintProductTypeSummary.status`. */
export const PRINT_PRODUCT_TYPE_STATUSES = ["ACTIVE", "INACTIVE"] as const;
