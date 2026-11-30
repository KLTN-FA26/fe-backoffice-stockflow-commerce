/**
 * Whether an address-book entry is the address the order already has (review m2, E-BO6). The BE answers a change to
 * the same address with 200 and records nothing - no change row, no `ADDRESS_CHANGE_FEE`, no appendix line, the
 * evidence left unclaimed (`ShippingAddressChangeService.check`) - so the dialog marks that entry, and reports a change
 * only when the order it gets back has another address. UI-only: the BE compares the whole snapshot and decides.
 * Pure - no React, no API.
 */

import type { CustomerAddressRef } from "@/lib/references/customer-lookup";
import type { Order } from "./types";

/** What the order model keeps of its shipping address (`toOrder`). */
export type OrderAddressFields = Pick<
  Order,
  "recipientName" | "recipientPhone" | "shippingAddressText"
>;

/** The address line as the order model writes it: line 1, line 2, ward, province; blank parts left out. */
export function addressLineText(parts: readonly (string | null | undefined)[]): string {
  return parts.filter((part): part is string => !!part?.trim()).join(", ");
}

/** The address-book entry is the order's current shipping address (recipient, phone and address line). */
export function isOrderAddress(address: CustomerAddressRef, order: OrderAddressFields): boolean {
  if (!order.shippingAddressText) return false;
  return (
    address.recipientName === order.recipientName &&
    address.phone === order.recipientPhone &&
    addressLineText([address.line1, address.line2, address.wardName, address.provinceName]) ===
      order.shippingAddressText
  );
}

/** The two orders ship to the same address - the change the BE answered with recorded nothing. */
export function sameOrderAddress(before: OrderAddressFields, after: OrderAddressFields): boolean {
  return (
    before.shippingAddressText === after.shippingAddressText &&
    before.recipientName === after.recipientName &&
    before.recipientPhone === after.recipientPhone
  );
}
