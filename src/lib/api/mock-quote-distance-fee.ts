/**
 * The shipping fee by distance band × m³ of a mock budget run (pricing plan 2026-12-03 §2), deterministic like the rest of
 * the mock budget: a delivery address is 25 km by road (band B2); a draft priced by province only has no road km
 * (NO_DESTINATION) until Sales pick a band by hand (`distanceBandCode`, BAND_BY_HAND). Per batch: drop fee + m³ × price,
 * at least the minimum, rounded up to 1 000 đ; each SKU's suggestion is its share by volume, rounded up per carton.
 * Pricing round 2: the answer lists the policy's bands (`choosableByHand` false for the open last band); a hand band is
 * refused while the road km is known (`BandByHandWithRoad`) or for the open band (`OpenBandByHand`), as the BE does.
 * Goong contract 04/12: an origin warehouse whose address has no point yet has no road km either (NO_ORIGIN) — Sales
 * pick the band by hand (BAND_BY_HAND) and the quote still saves.
 */

import { refuseInvalid } from "./mock-quote-refusal";

import type { MockBudgetInput } from "./mock-quote-budget";

const CARTON_M3 = 0.08;
const ROAD_KM = 25;
const MINIMUM = 500_000;
const STEP = 1_000;
const BANDS: Record<string, { dropFee: number; perM3: number }> = {
  B1: { dropFee: 200_000, perM3: 80_000 },
  B2: { dropFee: 300_000, perM3: 120_000 },
  B3: { dropFee: 600_000, perM3: 200_000 },
};
/** BE `DistanceShippingFee.bands`: the last band is open (no upper km) and priced per extra km — never chosen by hand. */
const BAND_OPTIONS = [
  { code: "B1", fromKm: 0, toKm: 10, pricePerExtraKm: null, choosableByHand: true },
  { code: "B2", fromKm: 10, toKm: 40, pricePerExtraKm: null, choosableByHand: true },
  { code: "B3", fromKm: 40, toKm: null, pricePerExtraKm: 4_000, choosableByHand: false },
].map((band) => ({
  ...band,
  dropFee: BANDS[band.code]?.dropFee ?? null,
  pricePerM3: BANDS[band.code]?.perM3 ?? null,
}));

/**
 * BE refusals of a hand band: `FreightDistancePolicyService` refuses it on `distanceBandCode` while the road km is known
 * (`BandByHandWithRoad`); `FreightDistancePricing.price` refuses it on `bandCode` when the policy in force has no such band
 * (`Unknown`) or when it is the open band priced per extra km (`OpenBandByHand`).
 */
function refuseHandBand(road: boolean, distanceBandCode: string) {
  if (!distanceBandCode) return;
  if (road)
    refuseInvalid("Đã có khoảng cách đường bộ: không chọn mốc bằng tay.", [
      {
        field: "distanceBandCode",
        message: "Đã có khoảng cách đường bộ, mốc theo km.",
        code: "BandByHandWithRoad",
      },
    ]);
  const band = BAND_OPTIONS.find((option) => option.code === distanceBandCode);
  if (!band)
    refuseInvalid("Bảng giá hiện hành không có mốc này.", [
      {
        field: "bandCode",
        message: `There is no band ${distanceBandCode} in the policy in force`,
        code: "Unknown",
      },
    ]);
  if (band && !band.choosableByHand)
    refuseInvalid("Mốc cuối (không giới hạn km) cần khoảng cách đường bộ.", [
      {
        field: "bandCode",
        message: "Mốc cuối cần khoảng cách đường bộ.",
        code: "OpenBandByHand",
      },
    ]);
}

const up = (value: number, step: number) => Math.ceil(value / step) * step;
const round3 = (value: number) => Math.round(value * 1000) / 1000;

export function mockDistanceFee(
  input: MockBudgetInput,
  distanceBandCode: string,
  hasOrigin = true,
) {
  const road = input.hasAddress && hasOrigin;
  refuseHandBand(road, distanceBandCode);
  const byHand = !road && distanceBandCode in BANDS;
  const bandCode = road ? "B2" : byHand ? distanceBandCode : null;
  const band = bandCode ? BANDS[bandCode] : undefined;
  const status = road
    ? "ROAD"
    : byHand
      ? "BAND_BY_HAND"
      : input.hasAddress
        ? "NO_ORIGIN"
        : "NO_DESTINATION";
  const batches = band
    ? Array.from({ length: input.batches }, (_, k) => {
        const cartons = input.lines.reduce((sum, line) => sum + (line.batchCartons[k] ?? 0), 0);
        const volumeM3 = round3(cartons * CARTON_M3);
        const volumeFee = Math.round(volumeM3 * band.perM3);
        const subtotal = band.dropFee + volumeFee;
        return {
          batchNo: k + 1,
          volumeM3,
          dropFee: band.dropFee,
          volumeFee,
          extraKmFee: 0,
          subtotal,
          minimumApplied: subtotal < MINIMUM,
          fee: up(Math.max(subtotal, MINIMUM), STEP),
        };
      })
    : [];
  const fee = band ? batches.reduce((sum, batch) => sum + batch.fee, 0) : null;
  const volume = input.lines.reduce((sum, line) => sum + line.cartons * CARTON_M3, 0);
  const suggestedSurchargePerCarton: Record<string, number> = {};
  if (fee !== null && volume > 0)
    input.lines.forEach((line) => {
      suggestedSurchargePerCarton[line.sku] = Math.ceil((fee * CARTON_M3) / volume);
    });
  return {
    policyId: "mock-distance-policy",
    policyVersionNo: 1,
    status,
    km: road ? ROAD_KM : null,
    bandCode,
    bandChosenByHand: byHand,
    batches,
    unmeasuredSkus: [] as string[],
    fee,
    suggestedSurchargePerCarton,
    bands: BAND_OPTIONS,
  };
}
