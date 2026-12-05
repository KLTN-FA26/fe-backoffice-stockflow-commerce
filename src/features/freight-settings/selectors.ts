/** Tham số vận chuyển — hàm thuần cho hiển thị. */

/**
 * The bands that may be chosen by hand (pricing round 2 item 6, BE `FreightDistancePricing.price`): not the open band
 * priced per extra km — chosen without a distance it has no km, and the BE refuses it (400 `OpenBandByHand`).
 */
export function choosableBands<T extends { pricePerExtraKm: number | null }>(
  bands: readonly T[],
): T[] {
  return bands.filter((band) => !(band.pricePerExtraKm != null && band.pricePerExtraKm > 0));
}

/** Multiple entries of one SKU become one map entry; no cartons are discarded at the request boundary. */
export function estimateCartons(lines: readonly { sku: string; cartons: number }[]) {
  if (!lines.length) return null;
  const cartons: Record<string, number> = {};
  for (const line of lines) cartons[line.sku] = (cartons[line.sku] ?? 0) + line.cartons;
  return cartons;
}
