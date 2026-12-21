/**
 * Mock routes of a customer's contacts (HOP-DONG-API-B §B2, BE `CustomerContactController`): list, add, edit, make
 * primary, delete, with the BE's rules — at most 20, exactly one primary (the first one always), the primary neither
 * unmarked nor deleted while others exist, phone or e-mail required, `version` checked on edit. A customer starts with
 * one primary contact made from its profile, as the BE migration did for existing customers.
 */

import { CUSTOMER_PERMISSIONS } from "@/constants";

import { registerMockRoute } from "./mock-adapter";
import { findMockCustomer } from "./mock-customer-store";
import {
  bodyOf,
  fail,
  noContent,
  ok,
  optimisticLock,
  pathParams,
  text,
  validationFailed,
} from "./mock-route-utils";
import { callerWith } from "./mock-sales-owner-store";

import type { AxiosRequestConfig } from "axios";
import type { MockResponseShape } from "./mock-route-utils";

interface MockContact {
  contactId: string;
  customerId: string;
  fullName: string;
  jobTitle: string | null;
  phone: string | null;
  email: string | null;
  note: string | null;
  primary: boolean;
  version: number;
}

const LIMIT = 20;
const PHONE = /^\+?[0-9][0-9 .()-]{5,30}$/;
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const store = new Map<string, MockContact[]>();
let sequence = 0;

const newId = () => {
  sequence += 1;
  return `c0c7${String(sequence).padStart(4, "0")}-0000-4000-8000-${String(sequence).padStart(12, "0")}`;
};

export function resetCustomerContactMockStore(): void {
  store.clear();
  sequence = 0;
}

function contactsOf(customerId: string): MockContact[] | null {
  const existing = store.get(customerId);
  if (existing) return existing;
  const customer = findMockCustomer(customerId);
  if (!customer) return null;
  const seeded: MockContact[] = [
    {
      contactId: newId(),
      customerId,
      fullName: customer.fullName,
      jobTitle: null,
      phone: customer.phone,
      email: customer.email,
      note: null,
      primary: true,
      version: 0,
    },
  ];
  store.set(customerId, seeded);
  return seeded;
}

const ordered = (rows: readonly MockContact[]) =>
  [...rows].sort(
    (a, b) => Number(b.primary) - Number(a.primary) || a.fullName.localeCompare(b.fullName, "vi"),
  );

const notFound = () => fail(404, "CUSTOMER_NOT_FOUND", "Customer not found");
const contactNotFound = () => fail(404, "CUSTOMER_CONTACT_NOT_FOUND", "Contact not found");
const primaryRequired = () =>
  fail(409, "CUSTOMER_CONTACT_PRIMARY_REQUIRED", "Make another contact primary first");

const orNull = (value: unknown) => text(value) || null;

/** Body → fields, or the BE's 400 for the first field that is wrong. */
function fieldsOf(
  config: AxiosRequestConfig,
): Omit<MockContact, "contactId" | "customerId" | "version"> | MockResponseShape {
  const body = bodyOf(config);
  const fields = {
    fullName: text(body.fullName),
    jobTitle: orNull(body.jobTitle),
    phone: orNull(body.phone),
    email: orNull(body.email),
    note: orNull(body.note),
    primary: body.primary === true,
  };
  if (!fields.fullName || fields.fullName.length > 200)
    return validationFailed("fullName", "Nhập họ tên (tối đa 200 ký tự)");
  if ((fields.jobTitle?.length ?? 0) > 100) return validationFailed("jobTitle", "Tối đa 100 ký tự");
  if (fields.phone && (fields.phone.length > 32 || !PHONE.test(fields.phone)))
    return validationFailed("phone", "Số điện thoại không hợp lệ");
  if (fields.email && (fields.email.length > 320 || !EMAIL.test(fields.email)))
    return validationFailed("email", "Email không hợp lệ");
  if ((fields.note?.length ?? 0) > 1000) return validationFailed("note", "Tối đa 1000 ký tự");
  if (!fields.phone && !fields.email)
    return validationFailed("phone", "Nhập điện thoại hoặc email");
  return fields;
}

const isResponse = (value: object): value is MockResponseShape =>
  "status" in value && "data" in value;

function markPrimary(rows: MockContact[], contactId: string) {
  for (const row of rows) {
    const next = row.contactId === contactId;
    if (row.primary !== next) {
      row.primary = next;
      row.version += 1;
    }
  }
}

async function withRows(
  config: AxiosRequestConfig,
  permission: string,
  act: (rows: MockContact[], params: Record<string, string>) => MockResponseShape,
): Promise<MockResponseShape> {
  const caller = await callerWith(permission);
  if (typeof caller !== "string") return caller;
  const params = pathParams(config);
  const rows = contactsOf(params.customerId ?? "");
  return rows ? act(rows, params) : notFound();
}

export function registerCustomerContactMockRoutes(): void {
  registerMockRoute("GET", "/customers/:customerId/contacts", (config) =>
    withRows(config, CUSTOMER_PERMISSIONS.read, (rows) => ok(ordered(rows))),
  );
  registerMockRoute("POST", "/customers/:customerId/contacts", (config) =>
    withRows(config, CUSTOMER_PERMISSIONS.update, (rows, params) => {
      if (rows.length >= LIMIT)
        return fail(409, "CUSTOMER_CONTACT_LIMIT_REACHED", "At most 20 contacts");
      const fields = fieldsOf(config);
      if (isResponse(fields)) return fields;
      const contact: MockContact = {
        ...fields,
        contactId: newId(),
        customerId: params.customerId ?? "",
        primary: false,
        version: 0,
      };
      rows.push(contact);
      if (fields.primary || rows.length === 1) markPrimary(rows, contact.contactId);
      return ok(contact, 201);
    }),
  );
  registerMockRoute("PUT", "/customers/:customerId/contacts/:contactId", (config) =>
    withRows(config, CUSTOMER_PERMISSIONS.update, (rows, params) => {
      const contact = rows.find((row) => row.contactId === params.contactId);
      if (!contact) return contactNotFound();
      if (bodyOf(config).version !== contact.version) return optimisticLock();
      const fields = fieldsOf(config);
      if (isResponse(fields)) return fields;
      if (contact.primary && !fields.primary) return primaryRequired();
      const wasPrimary = contact.primary;
      Object.assign(contact, fields, { primary: wasPrimary, version: contact.version + 1 });
      if (fields.primary && !wasPrimary) markPrimary(rows, contact.contactId);
      return ok(contact);
    }),
  );
  registerMockRoute("POST", "/customers/:customerId/contacts/:contactId/primary", (config) =>
    withRows(config, CUSTOMER_PERMISSIONS.update, (rows, params) => {
      const contact = rows.find((row) => row.contactId === params.contactId);
      if (!contact) return contactNotFound();
      markPrimary(rows, contact.contactId);
      return ok(contact);
    }),
  );
  registerMockRoute("DELETE", "/customers/:customerId/contacts/:contactId", (config) =>
    withRows(config, CUSTOMER_PERMISSIONS.update, (rows, params) => {
      const index = rows.findIndex((row) => row.contactId === params.contactId);
      if (index < 0) return contactNotFound();
      if (rows[index]?.primary && rows.length > 1) return primaryRequired();
      rows.splice(index, 1);
      return noContent();
    }),
  );
}
