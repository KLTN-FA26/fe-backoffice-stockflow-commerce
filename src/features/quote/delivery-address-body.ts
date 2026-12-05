/**
 * VC-7 (HOP-DONG-API shipping-fee-2026-12-01 §1.7): the new delivery address form ↔ `SaveAddressRequest` of
 * `POST /customers/{customerId}/addresses`. Shared with the order / contract address change — kept in
 * `lib/references/customer-address-form`; the quote's names stay for its callers.
 */

export {
  EMPTY_CUSTOMER_ADDRESS_FORM as EMPTY_ADDRESS_FORM,
  streetOfSuggestion,
  toSaveCustomerAddressBody as toDeliveryAddressBody,
} from "@/lib/references/customer-address-form";
