// Limits of the settings screens (BE FreightDistancePolicy domain, GeoPoint, the settings note), pricing plan 2026-12-03.
export const SETTINGS_LIMITS = {
  percentDecimals: 2,
  kmDecimals: 1,
  latitudeMin: 6,
  latitudeMax: 24,
  longitudeMin: 102,
  longitudeMax: 118,
  note: 500,
  percent: 100,
  bands: 10,
  km: 2000,
  roundingStep: 1_000_000,
  wholeDong: 999_999_999_999_999,
  batches: 50,
} as const;
