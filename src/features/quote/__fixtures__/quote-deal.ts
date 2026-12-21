/**
 * Pricing-request fixtures in the JSON shape HOP-DONG-API 2026-12-18 §6.7 fixes (BE `QuoteResponse` staff copy), built on
 * the demo quote of `quote-ds02.ts`: 60 cartons of the demo SKU over 2 batches, a Hồ Chí Minh address, drawn from a COSTED
 * pricing request. Null fields are left out (Jackson `non_null`).
 */

import { QUOTE_ACCEPTED, QUOTE_DRAFT_PLATE_UNPRICED } from "./quote-ds02";

export const ADDRESS_ID = "a0000000-0000-4000-8000-000000000001";
export const PRICING_REQUEST_ID = "c0000000-0000-4000-8000-000000000001";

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

export const PRICING_REQUEST = {
  id: PRICING_REQUEST_ID,
  requestNumber: "YCG-2099-0001",
  revisionNo: 1,
  status: "COSTED",
};

/** A draft drawn from a costed request: address, two batches of 30 cartons, the request. */
export const DEAL_READY = {
  deliveryAddressId: ADDRESS_ID,
  deliveryAddress: DELIVERY_ADDRESS,
  deliveryProvinceCode: "79",
  deliveryProvinceName: "Thành phố Hồ Chí Minh",
  plannedDeliveryBatches: 2,
  pricingRequest: PRICING_REQUEST,
  batchesFixed: true,
  lines: [
    {
      ...QUOTE_DRAFT_PLATE_UNPRICED.lines[0],
      tiers: [{ minQuantity: 60, unitPrice: 1150 }],
      cartonPrice: 1_150_000,
      batchCartons: [30, 30],
    },
  ],
};

/** The draft of `quote-ds02.ts` drawn from that request: one price per line, plate fee unpriced. */
export const DEAL_DRAFT = { ...QUOTE_DRAFT_PLATE_UNPRICED, ...DEAL_READY };

export const QUOTE_ACCEPTED_WITH_ADDRESS = {
  ...QUOTE_ACCEPTED,
  deliveryAddressId: ADDRESS_ID,
  deliveryAddress: DELIVERY_ADDRESS,
};
