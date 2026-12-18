/**
 * The pricing-request fields of a quote in the mock (HOP-DONG-API 2026-12-18 §6.2, §6.3, §6.4, §6.7): the staff view
 * (request, delivery facts, indicative batch amounts), turning an EditQuote body (`lineId` + `cartonPrice`) into the draft
 * the rules price, rebasing onto a newer revision, the send check, and the conversion's address rule (VC-8). No freight,
 * no warehouse (owner decision 18/12/2026).
 */

import { QUOTE_DEAL_ERROR_MESSAGES as D } from "@/constants/labels-quote-deal";

import { addressSnapshot, findCustomerAddress } from "./mock-quote-address-book";
import { refuse, refuseInvalid } from "./mock-quote-refusal";
import { text } from "./mock-route-utils";

import type { Wf02OrderAddress } from "./mock-contract-orders";
import type { MockQuote } from "./mock-quote-store";

/** §6.7 staff fields. */
export function quoteDealView(quote: MockQuote) {
  return {
    plannedDeliveryBatches: quote.plannedDeliveryBatches ?? null,
    deliveryProvinceCode: quote.deliveryProvinceCode ?? null,
    deliveryProvinceName: quote.deliveryProvinceName ?? null,
    deliveryAddressId: quote.deliveryAddressId ?? null,
    deliveryAddress: quote.deliveryAddress ?? null,
    pricingRequest: quote.pricingRequest ?? null,
    batchAmounts: [],
    batchesFixed: !!quote.pricingRequest,
  };
}

const record = (value: unknown): Record<string, unknown> =>
  value && typeof value === "object" ? (value as Record<string, unknown>) : {};

/**
 * §6.2: an EditQuote body names lines by id; SKU, cartons and batches stay the request's. The result is the draft body the
 * rules have always read (one carton price per line, fees PLATE_FEE only). A line id not on the quote is refused.
 */
export function draftBodyOf(quote: MockQuote, body: Record<string, unknown>) {
  const sent = Array.isArray(body.lines) ? body.lines.map(record) : [];
  const lines = sent.map((item) => {
    const line = quote.lines.find((candidate) => candidate.id === text(item.lineId));
    if (!line) refuse(400, "QUOTE_LINE_FROM_PRICING_REQUEST", D.QUOTE_LINE_FROM_PRICING_REQUEST);
    return {
      sku: line.sku,
      cartons: line.cartons,
      cartonPrice: item.cartonPrice,
      batchCartons: line.batchCartons ?? null,
      cartonSurchargePerCarton: item.cartonSurchargePerCarton,
      cartonSurchargeReason: item.cartonSurchargeReason,
    };
  });
  const fees = Array.isArray(body.fees) ? body.fees.map(record) : [];
  if (fees.some((fee) => fee.kind !== "PLATE_FEE"))
    refuseInvalid("Chỉ nhập phí khuôn.", [
      { field: "fees", message: "PLATE_FEE", code: "Pattern" },
    ]);
  return {
    validUntil: body.validUntil,
    terms: body.terms,
    requestedDeliveryDate: quote.requestedDeliveryDate,
    lines,
    fees,
    ids: sent.map((item) => text(item.lineId)),
  };
}

/** §6.3: a DRAFT takes the newer COSTED revision its request names. */
export function rebaseOnto(quote: MockQuote, pricingRequestId: string): void {
  const pending = quote.pricingRequest?.pendingRevision;
  if (!quote.pricingRequest || pending?.id !== pricingRequestId)
    refuse(409, "QUOTE_PRICING_REQUEST_NOT_A_REVISION", D.QUOTE_PRICING_REQUEST_NOT_A_REVISION);
  if (pending.status !== "COSTED")
    refuse(409, "PRICING_REQUEST_NOT_COSTED", D.PRICING_REQUEST_NOT_COSTED);
  quote.pricingRequest = {
    id: pending.id,
    requestNumber: quote.pricingRequest.requestNumber,
    revisionNo: pending.revisionNo,
    status: "COSTED",
    pendingRevision: null,
  };
}

/** §6.4: a request with a newer revision cannot be sent until the quote takes it. */
export function requireRequestCurrent(quote: MockQuote): void {
  if (quote.pricingRequest?.status === "SUPERSEDED")
    refuse(409, "QUOTE_PRICING_REQUEST_SUPERSEDED", D.QUOTE_PRICING_REQUEST_SUPERSEDED);
}

/**
 * Q7 (VC-8): with the accepted address the order goes there — another `shippingAddressId` is refused; a quote sent
 * before the address existed must name one of the customer's addresses (no default).
 */
export function requireConversionAddress(quote: MockQuote, body: Record<string, unknown>): void {
  const requested = text(body.shippingAddressId);
  if (quote.deliveryAddress) {
    if (requested && requested !== quote.deliveryAddressId)
      refuse(409, "QUOTE_DELIVERY_ADDRESS_FIXED", D.QUOTE_DELIVERY_ADDRESS_FIXED);
    return;
  }
  if (!requested)
    refuse(422, "QUOTE_CONVERSION_ADDRESS_REQUIRED", D.QUOTE_CONVERSION_ADDRESS_REQUIRED);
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
