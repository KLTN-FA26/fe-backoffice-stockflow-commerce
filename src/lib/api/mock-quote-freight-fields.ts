/**
 * Shipping-fee fields of a quote in the mock (HOP-DONG-API shipping-fee-2026-12-01 §1.7, §1.8, §3.3 Q1/Q2/Q5/Q7):
 * reading them from a save, the staff view, the send checks in the BE's order, and the conversion's address rule
 * (VC-8). Refusals use the error codes and Vietnamese sentences of §3.1.
 */

import { QUOTE_FREIGHT_ERROR_MESSAGES as M } from "@/constants/labels-quote-shipping";

import { addressSnapshot, findCustomerAddress } from "./mock-quote-address-book";
import { freightOf, offerKey, shippingFeeDetailOf } from "./mock-quote-budget";
import { refuse, refuseInvalid } from "./mock-quote-refusal";
import { text } from "./mock-route-utils";
import { getWarehouseStore } from "./mock-warehouse-store";

import type { Wf02OrderAddress } from "./mock-contract-orders";
import type { MockQuote } from "./mock-quote-store";

type FreightFields = Pick<
  MockQuote,
  | "plannedDeliveryBatches"
  | "deliveryProvinceCode"
  | "deliveryProvinceName"
  | "deliveryAddressId"
  | "deliveryAddress"
  | "originWarehouseId"
>;

/** Q1: the address must be one of the customer's SHIPPING addresses with recipient, phone, ward; the warehouse ACTIVE. */
export function readQuoteFreight(customerId: string, body: Record<string, unknown>): FreightFields {
  const batches = typeof body.plannedDeliveryBatches === "number" ? body.plannedDeliveryBatches : 1;
  if (!Number.isInteger(batches) || batches < 1 || batches > 20)
    refuseInvalid("Số đợt giao dự kiến từ 1 đến 20.", [
      { field: "plannedDeliveryBatches", message: "1 đến 20", code: "Max" },
    ]);
  const addressId = text(body.deliveryAddressId);
  const address = addressId ? findCustomerAddress(customerId, addressId) : undefined;
  if (addressId && !address) refuse(404, "ADDRESS_NOT_FOUND", "Không tìm thấy địa chỉ.");
  if (address && address.type !== "SHIPPING")
    refuseInvalid("Địa chỉ giao phải là địa chỉ giao hàng.", [
      { field: "deliveryAddressId", message: "SHIPPING", code: "Pattern" },
    ]);
  if (address && (!address.recipientName || !address.phone || !address.wardCode))
    refuse(422, "QUOTE_DELIVERY_ADDRESS_INCOMPLETE", M.QUOTE_DELIVERY_ADDRESS_INCOMPLETE);
  const warehouseId = text(body.originWarehouseId);
  const warehouse = warehouseId ? getWarehouseStore().warehouses.get(warehouseId) : undefined;
  if (warehouseId && !warehouse) refuse(404, "WAREHOUSE_NOT_FOUND", "Không tìm thấy kho.");
  if (warehouse && warehouse.status !== "ACTIVE")
    refuse(409, "QUOTE_ORIGIN_WAREHOUSE_INACTIVE", M.QUOTE_ORIGIN_WAREHOUSE_INACTIVE);
  return {
    plannedDeliveryBatches: batches,
    // §1.7: with an address, the province is the address's.
    deliveryProvinceCode: address?.provinceCode ?? (text(body.deliveryProvinceCode) || null),
    deliveryProvinceName: address?.provinceName ?? (text(body.deliveryProvinceName) || null),
    deliveryAddressId: address?.addressId ?? null,
    deliveryAddress: address ? addressSnapshot(address) : null,
    originWarehouseId: warehouse?.id ?? null,
  };
}

/** Q2 staff fields. */
export function quoteFreightView(quote: MockQuote) {
  return {
    plannedDeliveryBatches: quote.plannedDeliveryBatches ?? null,
    deliveryProvinceCode: quote.deliveryProvinceCode ?? null,
    deliveryProvinceName: quote.deliveryProvinceName ?? null,
    deliveryAddressId: quote.deliveryAddressId ?? null,
    deliveryAddress: quote.deliveryAddress ?? null,
    originWarehouseId: quote.originWarehouseId ?? null,
    originWarehouseName: quote.originWarehouseId
      ? (getWarehouseStore().warehouses.get(quote.originWarehouseId)?.name ?? null)
      : null,
    freight: freightOf(quote),
    shippingFeeDetail: shippingFeeDetailOf(quote),
  };
}

/** Q5, after the existing checks: address → warehouse → surcharges → an estimate matching the offer. */
export function requireFreightSendable(quote: MockQuote): void {
  if (!quote.deliveryAddress)
    refuse(422, "QUOTE_DELIVERY_ADDRESS_REQUIRED", M.QUOTE_DELIVERY_ADDRESS_REQUIRED);
  if (!quote.originWarehouseId)
    refuse(422, "QUOTE_ORIGIN_WAREHOUSE_REQUIRED", M.QUOTE_ORIGIN_WAREHOUSE_REQUIRED);
  if (quote.lines.some((line) => line.shippingSurchargePerCarton == null))
    refuse(422, "QUOTE_SHIPPING_SURCHARGE_MISSING", M.QUOTE_SHIPPING_SURCHARGE_MISSING);
  if (!freightOf(quote)?.matchesOffer || offerKey(quote) === null)
    refuse(409, "QUOTE_SHIPPING_ESTIMATE_STALE", M.QUOTE_SHIPPING_ESTIMATE_STALE);
}

/**
 * Q7 (VC-8): with the accepted address the order goes there — another `shippingAddressId` is refused; a quote sent
 * before the address existed must name one of the customer's addresses (no default).
 */
export function requireConversionAddress(quote: MockQuote, body: Record<string, unknown>): void {
  const requested = text(body.shippingAddressId);
  if (quote.deliveryAddress) {
    if (requested && requested !== quote.deliveryAddressId)
      refuse(409, "QUOTE_DELIVERY_ADDRESS_FIXED", M.QUOTE_DELIVERY_ADDRESS_FIXED);
    return;
  }
  if (!requested)
    refuse(422, "QUOTE_CONVERSION_ADDRESS_REQUIRED", M.QUOTE_CONVERSION_ADDRESS_REQUIRED);
  if (!findCustomerAddress(quote.customerId, requested))
    refuse(404, "ADDRESS_NOT_FOUND", "Không tìm thấy địa chỉ.");
}

/**
 * Q7 (VC-8): địa chỉ đơn ghi khi chuyển — ảnh chụp trên báo giá (địa chỉ khách đã chấp nhận, kể cả khi sổ địa chỉ đổi sau
 * đó), hoặc địa chỉ Sale chọn cho báo giá cũ. Gọi sau `requireConversionAddress`.
 */
export function conversionAddress(
  quote: MockQuote,
  body: Record<string, unknown>,
): Wf02OrderAddress | undefined {
  const snapshot =
    quote.deliveryAddress ??
    (() => {
      const chosen = findCustomerAddress(quote.customerId, text(body.shippingAddressId));
      return chosen ? addressSnapshot(chosen) : undefined;
    })();
  if (!snapshot) return undefined;
  return {
    recipientName: snapshot.recipientName,
    phone: snapshot.phone,
    line1: snapshot.line1,
    line2: snapshot.line2,
    wardCode: snapshot.wardCode,
    wardName: snapshot.wardName,
    provinceCode: snapshot.provinceCode,
    provinceName: snapshot.provinceName,
    countryCode: snapshot.countryCode,
  };
}
