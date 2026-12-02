/**
 * Shipping fee fixtures in the JSON shape of the BE `QuoteResponse` staff copy (decision 02/12/2026: no budget estimate,
 * no map point on the address), built on the demo quote of `quote-ds02.ts`: 60 cartons of the demo SKU over 2 batches, a
 * Hồ Chí Minh address. Null fields are left out (Jackson `non_null`).
 */

import { QUOTE_ACCEPTED, QUOTE_DRAFT_PLATE_UNPRICED } from "./quote-ds02";

export const ADDRESS_ID = "a0000000-0000-4000-8000-000000000001";
export const WAREHOUSE_ID = "b0000000-0000-4000-8000-000000000001";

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

/** The fields a draft needs to be sent (14 BR-38): address, warehouse, every line's surcharge. */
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
};

/** An accepted quote whose offer carried the address (VC-8): the order goes there, nothing to choose at conversion. */
export const QUOTE_ACCEPTED_WITH_ADDRESS = {
  ...QUOTE_ACCEPTED,
  deliveryAddressId: ADDRESS_ID,
  deliveryAddress: DELIVERY_ADDRESS,
  originWarehouseId: WAREHOUSE_ID,
  originWarehouseName: "Kho Hồ Chí Minh",
};
