/**
 * Sales add or fix a SHIPPING address in the customer's book from the pricing request form (VC-7, HOP-DONG-API
 * shipping-fee-2026-12-01 §1.7) and from the order / contract address change (17 §4.7): the existing `POST` / `PUT /customers/{customerId}/addresses`
 * (`customer-addresses:CREATE` / `:UPDATE`, held by SALES_STAFF — UI-only, Backend phải re-check). The body is checked
 * against the strict mirror of `SaveAddressRequest` before it leaves; the answer is read as a book option.
 * Invalidation: the book (`customerRefKeys.all`, key of `useCustomerAddressOptions`). Errors stay in the dialog.
 */

import { CUSTOMER_ADDRESS_DIALOG_LABELS as L } from "@/constants/labels-customer-address";
import { api } from "@/lib/api/client";
import { createMutation } from "@/lib/api/query-factory";

import { saveCustomerAddressInputSchema } from "./customer-address-form";
import { customerAddressRefSchema, customerRefKeys } from "./customer-lookup";

import type { SaveCustomerAddressInput } from "./customer-address-form";
import type { CustomerAddressRef } from "./customer-lookup";

const path = (customerId: string) => `/customers/${encodeURIComponent(customerId)}/addresses`;

export async function createCustomerAddress({
  customerId,
  body,
}: {
  customerId: string;
  body: SaveCustomerAddressInput;
}): Promise<CustomerAddressRef> {
  const { data } = await api.post<unknown>(
    path(customerId),
    saveCustomerAddressInputSchema.parse(body),
  );
  return customerAddressRefSchema.parse(data);
}

export async function updateCustomerAddress({
  customerId,
  addressId,
  body,
}: {
  customerId: string;
  addressId: string;
  body: SaveCustomerAddressInput;
}): Promise<CustomerAddressRef> {
  const { data } = await api.put<unknown>(
    `${path(customerId)}/${encodeURIComponent(addressId)}`,
    saveCustomerAddressInputSchema.parse(body),
  );
  return customerAddressRefSchema.parse(data);
}

export const useCreateCustomerAddress = createMutation(createCustomerAddress, {
  invalidate: [customerRefKeys.all],
  successMessage: L.created,
  showErrorToast: false,
});

export const useUpdateCustomerAddress = createMutation(updateCustomerAddress, {
  invalidate: [customerRefKeys.all],
  successMessage: L.updated,
  showErrorToast: false,
});
