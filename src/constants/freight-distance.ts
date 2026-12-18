/** Freight distance policy (BE `FreightDistancePolicyController`, pricing plan 2026-12-03 §2). */
export const FREIGHT_DISTANCE_API = {
  policy: "/freight-settings/distance-policy",
  versions: "/freight-settings/distance-policy/versions",
  estimate: "/freight-settings/distance-policy/estimate",
} as const;

export const FREIGHT_DISTANCE_KEYS = {
  freight: "freight-distance-policy",
  policy: "policy",
  versions: "versions",
} as const;
