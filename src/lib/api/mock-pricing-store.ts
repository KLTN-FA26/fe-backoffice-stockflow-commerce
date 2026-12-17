/**
 * Mock store of the freight distance policy (`/freight-settings/distance-policy`). The pricing settings it also held (the
 * approval threshold and the default plate fees) are gone with BE PR #680 (V20270420002110).
 */
import type { DistancePolicy } from "@/features/freight-settings/distance-types";

// Exact figures from BE V20270302000300, plan §2.1. IDs for subsequently created records are generated.
const seedPolicy = (): DistancePolicy => ({
  id: "bacfd6fd-aa0f-6011-14f5-c3da07f8f1d1",
  versionNo: 1,
  minimumFee: 50000,
  roundingStep: 1000,
  // BE V20270303000300 seeds this note in English (a BE gap: demo seed text is Vietnamese); the mock shows it translated
  note: "Số liệu mẫu theo kế hoạch giá 03/12/2026; Quản lý kinh doanh đặt số thật",
  savedAt: new Date().toISOString(),
  savedByName: null,
  bands: [
    {
      bandNo: 1,
      code: "A",
      fromKm: 0,
      toKm: 10,
      dropFee: 30000,
      pricePerM3: 120000,
      pricePerExtraKm: null,
    },
    {
      bandNo: 2,
      code: "B",
      fromKm: 10,
      toKm: 20,
      dropFee: 50000,
      pricePerM3: 150000,
      pricePerExtraKm: null,
    },
    {
      bandNo: 3,
      code: "C",
      fromKm: 20,
      toKm: null,
      dropFee: 80000,
      pricePerM3: 180000,
      pricePerExtraKm: 4000,
    },
  ],
});
export const pricingMock = {
  policies: [seedPolicy()],
  // No invented road distances. Tests/development may supply an actual lookup answer for a coordinate pair.
  roadKm: new Map<string, number>(),
};
export function resetPricingMock() {
  pricingMock.policies = [seedPolicy()];
  pricingMock.roadKm.clear();
}
