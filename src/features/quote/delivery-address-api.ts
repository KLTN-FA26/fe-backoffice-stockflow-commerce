/**
 * VC-7 (HOP-DONG-API shipping-fee-2026-12-01 §1.7): a delivery address Sales type on the quote goes into the customer's
 * address book through the existing `POST /customers/{customerId}/addresses` (`customer-addresses:CREATE`, which Sales
 * hold) — no endpoint of its own. The body is checked against the strict mirror of `SaveAddressRequest` before it leaves.
 */

import { api } from "@/lib/api/client";

import { createdCustomerAddressDtoSchema } from "./quote-freight-schemas";
import { quoteDeliveryAddressInputSchema } from "./request-schemas";

import type { CreatedCustomerAddress, QuoteDeliveryAddressInput } from "./types";

export interface CreateQuoteDeliveryAddressInput {
  customerId: string;
  body: QuoteDeliveryAddressInput;
}

export async function createQuoteDeliveryAddress({
  customerId,
  body,
}: CreateQuoteDeliveryAddressInput): Promise<CreatedCustomerAddress> {
  const { data } = await api.post<unknown>(
    `/customers/${encodeURIComponent(customerId)}/addresses`,
    quoteDeliveryAddressInputSchema.parse(body),
  );
  return createdCustomerAddressDtoSchema.parse(data);
}
