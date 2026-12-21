/**
 * Mock routes of the customer's address book (BE `CustomerAddressController`: `GET` / `POST
 * /customers/{customerId}/addresses`, `PUT …/{addressId}`, answers `CustomerAddressResponse`). They used to ride with the
 * quote freight routes and went when those were removed (18/12/2026), which left the pricing request form's address
 * picker empty and its revision form without the request's address.
 */

import { registerMockRoute } from "./mock-adapter";
import {
  createCustomerAddress,
  customerAddresses,
  updateCustomerAddress,
} from "./mock-quote-address-book";
import { guarded, refuseNotFound } from "./mock-quote-refusal";
import { bodyOf, isUuidText, ok, pathParams } from "./mock-route-utils";

import type { AxiosRequestConfig } from "axios";

const customerIdOf = (config: AxiosRequestConfig) => {
  const id = pathParams(config).customerId ?? "";
  if (!isUuidText(id)) refuseNotFound();
  return id;
};

export function registerCustomerAddressMockRoutes(): void {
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
  registerMockRoute(
    "PUT",
    "/customers/:customerId/addresses/:addressId",
    guarded((config) =>
      ok(
        updateCustomerAddress(
          customerIdOf(config),
          pathParams(config).addressId ?? "",
          bodyOf(config),
        ),
      ),
    ),
  );
}
