/**
 * VC-7 (HOP-DONG-API shipping-fee-2026-12-01 §1.7): a delivery address Sales type on the quote goes into the customer's
 * address book through the existing `POST /customers/{customerId}/addresses` (`customer-addresses:CREATE`, which Sales
 * hold) — no endpoint of its own. Shared with the order address change: `lib/references/customer-address-save`.
 */

export { createCustomerAddress as createQuoteDeliveryAddress } from "@/lib/references/customer-address-save";
