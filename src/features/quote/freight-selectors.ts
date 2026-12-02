/**
 * Shipping fee of a quote — pure selectors over the quote view (HOP-DONG-API shipping-fee-2026-12-01 §1.7, §1.8, §3.3
 * Q5): what a send still needs, in the order the BE refuses it, so the screen says it before Sales click.
 */

import { QUOTE_FREIGHT_ERROR_MESSAGES } from "@/constants/labels-quote-shipping";

import { sendBlockReason } from "./selectors";

import type { Quote, QuoteDeliveryAddress } from "./types";

/** One condition of a send (VC-7 address, VC-9 warehouse, VC-2 surcharges, §1.8 an estimate matching the offer). */
export type FreightReadinessKey = "address" | "warehouse" | "surcharges" | "estimate";

export interface FreightReadinessItem {
  key: FreightReadinessKey;
  ok: boolean;
}

type FreightQuote = Pick<
  Quote,
  "deliveryAddress" | "originWarehouseId" | "shippingFeeDerived" | "freight"
>;

/** The BE refusal each missing condition would bring (Q5 order). */
const REFUSAL: Readonly<Record<FreightReadinessKey, keyof typeof QUOTE_FREIGHT_ERROR_MESSAGES>> = {
  address: "QUOTE_DELIVERY_ADDRESS_REQUIRED",
  warehouse: "QUOTE_ORIGIN_WAREHOUSE_REQUIRED",
  surcharges: "QUOTE_SHIPPING_SURCHARGE_MISSING",
  estimate: "QUOTE_SHIPPING_ESTIMATE_STALE",
};

/**
 * 14 BR-38 (mới, VC-7) / BR-34 (sửa 2026-12-01) — `Quote.requireSendable`, `tg_quote_send_ready`: a send needs the
 * delivery address snapshot, the origin warehouse, every carton line's surcharge and a budget estimate matching the
 * offer. UI-only — Backend phải re-check (QuoteService.send, the same checks before a price review).
 */
export function freightReadiness(quote: FreightQuote): FreightReadinessItem[] {
  return [
    { key: "address", ok: quote.deliveryAddress != null },
    { key: "warehouse", ok: !!quote.originWarehouseId },
    { key: "surcharges", ok: quote.shippingFeeDerived },
    { key: "estimate", ok: quote.freight?.matchesOffer === true },
  ];
}

/** The sentence of the first missing condition, or null when the quote may be sent as far as the shipping fee goes. */
export function freightSendBlockReason(quote: FreightQuote): string | null {
  const missing = freightReadiness(quote).find((item) => !item.ok);
  return missing ? QUOTE_FREIGHT_ERROR_MESSAGES[REFUSAL[missing.key]] : null;
}

/**
 * Why the quote cannot be sent yet: the price / fee / tax / validity reasons of `sendBlockReason` first, then the
 * shipping fee's (Q5 order: the BE runs the new checks after the existing ones). Shown under the send button.
 */
export function quoteSendBlockReason(
  quote: Parameters<typeof sendBlockReason>[0] & FreightQuote,
): string | null {
  return sendBlockReason(quote) ?? freightSendBlockReason(quote);
}

/** A delivery address snapshot in one line: recipient, phone, street, ward, province (empty parts left out). */
export function formatDeliveryAddress(address: QuoteDeliveryAddress): string {
  return [
    address.recipientName,
    address.phone,
    address.line1,
    address.line2,
    address.wardName,
    address.provinceName,
  ]
    .filter(Boolean)
    .join(", ");
}
