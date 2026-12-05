/**
 * Shipping fee fixtures in the JSON shape HOP-DONG-API shipping-fee-2026-12-01 §3.3 fixes (BE `QuoteResponse` staff copy,
 * `QuoteShippingBudgetResponse`), built on the demo quote of `quote-ds02.ts`: 60 cartons of the demo SKU over 2 batches,
 * a Hồ Chí Minh address, priced by distance band × m³ (no vehicle budget since the owner decision of 2026-12-05). Null
 * fields are left out (Jackson `non_null`).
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
    suggestedFee: 440040,
    fee: 440040,
    computedAt: "2099-11-12T04:00:00Z",
    computedByName: "Trần Sales",
  },
};

/**
 * `/budget` priced: the fee by distance is 480 000 đ over 60 cartons, so the suggestion is 8 000 đ / thùng and
 * `suggestedFee` = 8 000 × 60 = 480 000 (pricing round 2 item 4).
 */
export const BUDGET_PRICED = {
  estimateId: ESTIMATE_ID,
  quoteId: QUOTE_DRAFT_PLATE_UNPRICED.id,
  computedAt: "2099-11-12T04:00:00Z",
  computedByName: "Trần Sales",
  originWarehouseId: WAREHOUSE_ID,
  deliveryProvinceCode: "79",
  totals: { cartons: 60, volumeM3: 4.8, weightKg: 300, missing: [] },
  lines: [
    {
      sku: SKU,
      cartons: 60,
      batchCartons: [30, 30],
      cartonVolumeM3: 0.08,
      volumeM3: 4.8,
      estimable: true,
      suggestedSurchargePerCarton: 8000,
    },
  ],
  suggestedFee: 480000,
  fingerprint: "abc",
  /** Pricing plan §2: the fee by distance band × m³ — what the suggestions come from. */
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

/** `/budget` with no distance fee (no policy, or not priced): no suggestion; Sales type the surcharges (200, not an error). */
export const BUDGET_NOT_PRICED = {
  ...BUDGET_PRICED,
  lines: [{ ...BUDGET_PRICED.lines[0], suggestedSurchargePerCarton: undefined }],
  suggestedFee: undefined,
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
