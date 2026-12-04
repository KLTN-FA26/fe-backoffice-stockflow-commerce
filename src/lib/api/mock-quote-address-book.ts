/**
 * Address book of the WF-02 demo customers for the mock (BE `CustomerAddressController`, `SaveAddressRequest`,
 * `CustomerAddressResponse`): each seed customer starts with its shipping and billing address (`mock-quote-seed.ts`, the
 * addresses of the demo orders, both default); `POST /customers/{id}/addresses` adds one (VC-7: a delivery address typed
 * on a quote). Checks as the bean validation of `SaveAddressRequest` does, messages as `messages_vi`.
 */

import { refuse, refuseInvalid } from "./mock-quote-refusal";
import { WF02_CUSTOMERS } from "./mock-quote-seed";
import { text } from "./mock-route-utils";

import type { MockFieldError } from "./mock-quote-refusal";

export interface MockCustomerAddress {
  addressId: string;
  customerId: string;
  type: "SHIPPING" | "BILLING";
  recipientName: string;
  phone: string;
  line1: string;
  line2: string | null;
  wardCode: string;
  wardName: string;
  provinceCode: string;
  provinceName: string;
  countryCode: string;
  postalCode: string | null;
  defaultAddress: boolean;
  version: number;
  latitude: number | null;
  longitude: number | null;
  geoSource: string | null;
}

/** BE `@VietnamPhone`, as the back office checks it (`lib/validation/primitives`). */
const PHONE = /^(\+84|0)\d{9,10}$/;

/** Seed addresses get stable ids: customer n, kind k → `ad00000n-0000-4000-8000-00000000000k`. */
const seedId = (customer: number, kind: number) =>
  `ad00000${customer}-0000-4000-8000-00000000000${kind}`;

let book: MockCustomerAddress[] | null = null;

function store(): MockCustomerAddress[] {
  book ??= WF02_CUSTOMERS.flatMap((seed, index) =>
    (["SHIPPING", "BILLING"] as const).map((type, kind) => {
      const address = type === "SHIPPING" ? seed.shipping : seed.billing;
      return {
        ...address,
        addressId: seedId(index + 1, kind + 1),
        customerId: seed.customerId,
        type,
        line2: null,
        postalCode: null,
        defaultAddress: true,
        version: 0,
        latitude: null,
        longitude: null,
        geoSource: null,
      };
    }),
  );
  return book;
}

export function customerAddresses(customerId: string): MockCustomerAddress[] {
  return store().filter((address) => address.customerId === customerId.toLowerCase());
}

export function findCustomerAddress(
  customerId: string,
  addressId: string,
): MockCustomerAddress | undefined {
  return customerAddresses(customerId).find((address) => address.addressId === addressId);
}

const required = (
  body: Record<string, unknown>,
  field: string,
  max: number,
  errors: MockFieldError[],
): string => {
  const value = text(body[field]);
  if (!value || value.length > max)
    errors.push({ field, message: `${field}: bắt buộc, tối đa ${max} ký tự.`, code: "NotBlank" });
  return value;
};

/** `POST /customers/{customerId}/addresses` — one more address; a new default would unset the others (not needed here). */
export function createCustomerAddress(
  customerId: string,
  body: Record<string, unknown>,
): MockCustomerAddress {
  if (!WF02_CUSTOMERS.some((seed) => seed.customerId === customerId.toLowerCase()))
    refuse(404, "CUSTOMER_NOT_FOUND", "Không tìm thấy khách hàng.");
  const created: MockCustomerAddress = {
    ...savedFields(body),
    addressId: crypto.randomUUID(),
    customerId: customerId.toLowerCase(),
    version: 0,
  };
  store().push(created);
  return created;
}

/**
 * `PUT /customers/{customerId}/addresses/{addressId}` — the whole address again (e.g. "Ghim ngay" adds its point); a
 * stale `version` is 409 OPTIMISTIC_LOCK.
 */
export function updateCustomerAddress(
  customerId: string,
  addressId: string,
  body: Record<string, unknown>,
): MockCustomerAddress {
  const current = findCustomerAddress(customerId, addressId);
  if (!current) refuse(404, "ADDRESS_NOT_FOUND", "Không tìm thấy địa chỉ.");
  if (typeof body.version === "number" && body.version !== current.version)
    refuse(409, "OPTIMISTIC_LOCK", "Địa chỉ vừa được người khác sửa.");
  Object.assign(current, savedFields(body), { version: current.version + 1 });
  return current;
}

/** The fields `SaveAddressRequest` carries, checked as its bean validation does. */
function savedFields(
  body: Record<string, unknown>,
): Omit<MockCustomerAddress, "addressId" | "customerId" | "version"> {
  const errors: MockFieldError[] = [];
  const type = text(body.type);
  if (type !== "SHIPPING" && type !== "BILLING")
    errors.push({
      field: "type",
      message: "Loại địa chỉ là SHIPPING hoặc BILLING.",
      code: "Pattern",
    });
  const phone = text(body.phone);
  if (!PHONE.test(phone))
    errors.push({ field: "phone", message: "Số điện thoại không hợp lệ.", code: "VietnamPhone" });
  const address = {
    recipientName: required(body, "recipientName", 200, errors),
    line1: required(body, "line1", 255, errors),
    wardCode: required(body, "wardCode", 20, errors),
    wardName: required(body, "wardName", 120, errors),
    provinceCode: required(body, "provinceCode", 20, errors),
    provinceName: required(body, "provinceName", 120, errors),
  };
  if (text(body.countryCode) !== "VN")
    errors.push({
      field: "countryCode",
      message: "only VN addresses are supported",
      code: "Pattern",
    });
  if (errors.length > 0) refuseInvalid("Địa chỉ chưa hợp lệ.", errors);
  const latitude = typeof body.latitude === "number" ? body.latitude : null;
  const longitude = typeof body.longitude === "number" ? body.longitude : null;
  return {
    ...address,
    type: type === "BILLING" ? "BILLING" : "SHIPPING",
    phone,
    line2: text(body.line2) || null,
    countryCode: "VN",
    postalCode: text(body.postalCode) || null,
    defaultAddress: body.defaultAddress === true,
    latitude,
    longitude,
    geoSource: latitude !== null && longitude !== null ? text(body.geoSource) || null : null,
  };
}

export type MockAddressSnapshot = Omit<
  MockCustomerAddress,
  "addressId" | "customerId" | "type" | "defaultAddress" | "version"
>;

/** The quote's snapshot of an address (HOP-DONG-API shipping-fee §1.7): what the customer sees and the order gets. */
export function addressSnapshot(address: MockCustomerAddress): MockAddressSnapshot {
  const {
    addressId: _id,
    customerId: _c,
    type: _t,
    defaultAddress: _d,
    version: _v,
    ...rest
  } = address;
  return rest;
}

/** Test helper: forget the addresses added since the seed. */
export function resetMockAddressBook(): void {
  book = null;
}
