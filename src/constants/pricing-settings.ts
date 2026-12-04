export const PRICING_SETTINGS_PERMISSIONS = {
  read: "sales-pricing-settings:READ",
  update: "sales-pricing-settings:UPDATE",
} as const;

export const PRICING_API = {
  threshold: "/pricing-settings/price-approval",
  thresholdChanges: "/pricing-settings/price-approval/changes",
  plateFees: "/pricing-settings/plate-fees",
  plateChanges: "/pricing-settings/plate-fees/changes",
  plateLookup: "/pricing-settings/plate-fees/lookup",
  plateFee: (id: string) => `/pricing-settings/plate-fees/${id}`,
  priceCheck: "/quotes/price-check",
  policy: "/freight-settings/distance-policy",
  versions: "/freight-settings/distance-policy/versions",
  estimate: "/freight-settings/distance-policy/estimate",
  origins: "/freight-settings/origins",
  origin: (id: string) => `/freight-settings/origins/${id}`,
  /** Pricing round 2 item 9: the log of departure point changes, newest first, at most 200. */
  originChanges: "/freight-settings/origins/changes",
} as const;

// PricingSettingRequests / FreightDistancePolicy domain (pricing plan 2026-12-03 §§1–3).
export const PRICING_LIMITS = {
  lines: 100,
  percentDecimals: 2,
  kmDecimals: 1,
  latitudeMin: 6,
  latitudeMax: 24,
  longitudeMin: 102,
  longitudeMax: 118,
  note: 500,
  percent: 100,
  colours: 12,
  bands: 10,
  km: 2000,
  roundingStep: 1_000_000,
  wholeDong: 999_999_999_999_999,
  batches: 50,
  debounceMs: 300,
} as const;
export const PRICING_KEYS = {
  root: "pricing-settings",
  freight: "freight-distance-policy",
  check: "quote-price-check",
  threshold: "threshold",
  plateFees: "plate-fees",
  changes: "changes",
  origins: "origins",
  originChanges: "origin-changes",
  policy: "policy",
  versions: "versions",
  tab: "pricingTab",
  historyPage: "pricingHistoryPage",
} as const;

export const PRICING_TABS = {
  threshold: "threshold",
  plates: "plates",
  changes: "changes",
} as const;
