/**
 * Mock routes of the quote's delivery address (HOP-DONG-API shipping-fee-2026-12-01 §3.3, decision 02/12/2026: the
 * budget estimate and its routes are gone), so a draft can be sent and converted with `NEXT_PUBLIC_USE_MOCK=true`:
 * - `GET` / `POST /customers/{customerId}/addresses` — the address book of the demo customers (VC-7).
 * Validation as the BE (400 VALIDATION_FAILED with field errors; 404 for an unknown customer).
 */

import { registerMockRoute } from "./mock-adapter";
import { customerAddresses, createCustomerAddress } from "./mock-quote-address-book";
import { guarded, refuseNotFound } from "./mock-quote-refusal";
import { bodyOf, isUuidText, ok, pathParams } from "./mock-route-utils";

import type { AxiosRequestConfig } from "axios";

const customerIdOf = (config: AxiosRequestConfig) => {
  const id = pathParams(config).customerId ?? "";
  if (!isUuidText(id)) refuseNotFound();
  return id;
};

export function registerQuoteFreightMockRoutes(): void {
  registerMockRoute(
    "GET",
    "/customers/:customerId/addresses",
    guarded((config) => ok(customerAddresses(customerIdOf(config)))),
  );
  registerMockRoute(
    "POST",
    "/customers/:customerId/addresses",
    guarded((config) => ok(createCustomerAddress(customerIdOf(config), bodyOf(config)), 201)),
  );
}
