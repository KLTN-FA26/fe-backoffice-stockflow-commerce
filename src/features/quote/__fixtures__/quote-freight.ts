/**
 * Shipping fee fixtures in the JSON shape HOP-DONG-API shipping-fee-2026-12-01 §3.3 fixes (BE `QuoteResponse` staff copy,
 * `QuoteShippingBudgetResponse`), built on the demo quote of `quote-ds02.ts`: 60 cartons of the demo SKU over 2 batches,
 * a Hồ Chí Minh address, budget priced from the rental catalogue. Null fields are left out (Jackson `non_null`).
 */

import { QUOTE_ACCEPTED, QUOTE_DRAFT_PLATE_UNPRICED, SKU } from "./quote-ds02";

export const ADDRESS_ID = "a0000000-0000-4000-8000-000000000001";
export const WAREHOUSE_ID = "b0000000-0000-4000-8000-000000000001";
export const ESTIMATE_ID = "e0000000-0000-4000-8000-000000000001";

export const DELIVERY_ADDRESS = {
  recipientName: "Kho A",
  phone: "0900000000",
  line1: "12 Nguyễn Huệ",
  wardCode: "26734",
  wardName: "Phường Bến Nghé",
  provinceCode: "79",
  provinceName: "Thành phố Hồ Chí Minh",
  countryCode: "VN",
};

/** The fields a draft needs to be sent (§1.7, §1.8): address, warehouse, surcharges, an estimate matching it. */
export const FREIGHT_READY = {
  deliveryAddressId: ADDRESS_ID,
  deliveryAddress: DELIVERY_ADDRESS,
  deliveryProvinceCode: "79",
  deliveryProvinceName: "Thành phố Hồ Chí Minh",
  originWarehouseId: WAREHOUSE_ID,
  originWarehouseName: "Kho Hồ Chí Minh",
  plannedDeliveryBatches: 2,
  shippingFeeDerived: true,
  lines: [
    {
      ...QUOTE_DRAFT_PLATE_UNPRICED.lines[0],
      batchCartons: [30, 30],
      shippingSurchargePerCarton: 7334,
    },
  ],
  freight: {
    estimateId: ESTIMATE_ID,
    matchesOffer: true,
    status: "PRICED",
    routeKind: "UNKNOWN",
    contingencyPercent: 10,
    estimatedCost: 400000,
    budget: 440000,
    suggestedFee: 440040,
    fee: 440040,
    difference: 40,
    differencePercent: 0.01,
    computedAt: "2099-11-12T04:00:00Z",
    computedByName: "Trần Sales",
  },
};

const batch = (batchNo: number) => ({
  batchNo,
  cartons: 30,
  volumeM3: 2.4,
  weightKg: 150,
  status: "PRICED",
  chosen: {
    vehicleTypeId: "vt-1",
    code: "TRUCK_1T",
    name: "Xe tải 1 tấn",
    vehicles: 1,
    lastVehicleFillPercent: 40,
  },
  options: [],
  priceSource: "RENTAL_PRICE",
  unitPriceExclVat: 200000,
  costExclVat: 200000,
});

/**
 * `/budget` priced: 2 × 200 000 đ excl. VAT, +10 % → 440 000; the vehicle budget's share ceil(440 000 / 60) = 7 334 đ /
 * thùng is `budgetSurchargePerCarton` (profit / loss only); the suggestion is the distance fee's 8 000 đ / thùng, so
 * `suggestedFee` = 8 000 × 60 = 480 000 and `suggestedDifference` = 480 000 − 440 000 (pricing round 2 item 4).
 */
export const BUDGET_PRICED = {
  estimateId: ESTIMATE_ID,
  quoteId: QUOTE_DRAFT_PLATE_UNPRICED.id,
  computedAt: "2099-11-12T04:00:00Z",
  computedByName: "Trần Sales",
  originWarehouseId: WAREHOUSE_ID,
  deliveryProvinceCode: "79",
  routeKind: "UNKNOWN",
  contingencyPercent: 10,
  status: "PRICED",
  totals: { cartons: 60, volumeM3: 4.8, weightKg: 300, missing: [] },
  batches: [batch(1), batch(2)],
  estimatedCost: 400000,
  budget: 440000,
  lines: [
    {
      sku: SKU,
      cartons: 60,
      batchCartons: [30, 30],
      cartonVolumeM3: 0.08,
      volumeM3: 4.8,
      estimable: true,
      budgetShare: 440000,
      budgetPerCarton: 7333.3333,
      budgetSurchargePerCarton: 7334,
      suggestedSurchargePerCarton: 8000,
    },
  ],
  suggestedFee: 480000,
  suggestedDifference: 40000,
  fingerprint: "abc",
  /** Pricing plan §2: the fee by distance band × m³ — what the suggestions come from (8 000 ≠ the vehicle 7 334). */
  distanceShippingFee: {
    policyId: "d0000000-0000-4000-8000-000000000001",
    policyVersionNo: 3,
    status: "ROAD",
    km: 25.4,
    bandCode: "B2",
    bandChosenByHand: false,
    batches: [1, 2].map((batchNo) => ({
      batchNo,
      volumeM3: 2.4,
      dropFee: 150000,
      volumeFee: 72000,
      extraKmFee: 0,
      subtotal: 222000,
      minimumApplied: true,
      fee: 240000,
    })),
    fee: 480000,
    suggestedSurchargePerCarton: { [SKU]: 8000 },
    /** The policy's bands; the open last one needs the km (`choosableByHand` false). */
    bands: [
      {
        code: "B1",
        fromKm: 0,
        toKm: 10,
        dropFee: 100000,
        pricePerM3: 20000,
        choosableByHand: true,
      },
      {
        code: "B2",
        fromKm: 10,
        toKm: 40,
        dropFee: 150000,
        pricePerM3: 30000,
        choosableByHand: true,
      },
      {
        code: "B3",
        fromKm: 40,
        dropFee: 200000,
        pricePerM3: 40000,
        pricePerExtraKm: 3000,
        choosableByHand: false,
      },
    ],
  },
};

/** `/budget` not priced: every batch timed out; Sales then type the surcharges (§1.4: 200, not an error). */
export const BUDGET_NOT_PRICED = {
  ...BUDGET_PRICED,
  status: "NOT_PRICED",
  notPricedReason: "TIMED_OUT",
  batches: [
    { ...batch(1), status: "NOT_PRICED", notPricedReason: "TIMED_OUT", chosen: undefined },
    { ...batch(2), status: "NOT_PRICED", notPricedReason: "TIMED_OUT", chosen: undefined },
  ],
  estimatedCost: undefined,
  budget: undefined,
  lines: [
    {
      ...BUDGET_PRICED.lines[0],
      budgetShare: undefined,
      budgetPerCarton: undefined,
      budgetSurchargePerCarton: undefined,
      suggestedSurchargePerCarton: undefined,
    },
  ],
  suggestedFee: undefined,
  suggestedDifference: undefined,
  distanceShippingFee: null,
};

/** An accepted quote whose offer carried the address (VC-8): the order goes there, nothing to choose at conversion. */
export const QUOTE_ACCEPTED_WITH_ADDRESS = {
  ...QUOTE_ACCEPTED,
  deliveryAddressId: ADDRESS_ID,
  deliveryAddress: DELIVERY_ADDRESS,
  originWarehouseId: WAREHOUSE_ID,
  originWarehouseName: "Kho Hồ Chí Minh",
};
