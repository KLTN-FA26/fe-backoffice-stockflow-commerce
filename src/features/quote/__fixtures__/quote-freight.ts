/**
 * Shipping fee fixtures in the JSON shape HOP-DONG-API shipping-fee-2026-12-01 §3.3 fixes (BE `QuoteResponse` staff copy,
 * `QuoteShippingBudgetResponse`), built on the demo quote of `quote-ds02.ts`: 60 cartons of the demo SKU over 2 batches,
 * a Hồ Chí Minh address, budget priced by Ahamove. Null fields are left out (Jackson `non_null`).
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
    routeKind: "INTRA_PROVINCE",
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

const batch = (batchNo: number, carrierEnvironment = "PRODUCTION") => ({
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
  priceSource: "AHAMOVE_ESTIMATE",
  carrierCode: "AHAMOVE",
  serviceCode: "SGN-TRUCK-1000",
  carrierEnvironment,
  unitPriceInclVat: 216000,
  unitVat: 16000,
  unitPriceExclVat: 200000,
  costExclVat: 200000,
});

/** `/budget` priced: 2 × 200 000 đ excl. VAT, +10 % → 440 000; suggestion ceil(440 000 / 60) = 7 334 đ / thùng. */
export const BUDGET_PRICED = {
  estimateId: ESTIMATE_ID,
  quoteId: QUOTE_DRAFT_PLATE_UNPRICED.id,
  computedAt: "2099-11-12T04:00:00Z",
  computedByName: "Trần Sales",
  originWarehouseId: WAREHOUSE_ID,
  deliveryProvinceCode: "79",
  routeKind: "INTRA_PROVINCE",
  contingencyPercent: 10,
  status: "PRICED",
  totals: { cartons: 60, volumeM3: 4.8, weightKg: 300, missing: [] },
  // Batch 2 was priced by the carrier's test environment (§1.3 `carrierEnvironment`).
  batches: [batch(1), batch(2, "STAGING")],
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
      suggestedSurchargePerCarton: 7334,
    },
  ],
  suggestedFee: 440040,
  suggestedDifference: 40,
  fingerprint: "abc",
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
      suggestedSurchargePerCarton: undefined,
    },
  ],
  suggestedFee: undefined,
  suggestedDifference: undefined,
};

/** An accepted quote whose offer carried the address (VC-8): the order goes there, nothing to choose at conversion. */
export const QUOTE_ACCEPTED_WITH_ADDRESS = {
  ...QUOTE_ACCEPTED,
  deliveryAddressId: ADDRESS_ID,
  deliveryAddress: DELIVERY_ADDRESS,
  originWarehouseId: WAREHOUSE_ID,
  originWarehouseName: "Kho Hồ Chí Minh",
};
