/**
 * Người liên hệ của công ty khách (HOP-DONG-API-B §B2). Đọc `customer-customers:READ`, ghi `customer-customers:UPDATE` (chỉ
 * BO). Sửa gửi `version` của bản đang mở → người khác vừa sửa thì 409 `OPTIMISTIC_LOCK`, không ghi đè thầm.
 */

import { api } from "@/lib/api/client";

import { customerContactDtoSchema, customerContactListDtoSchema } from "./contacts-schemas";

import type { CustomerContact, CustomerContactValues } from "./types";

const contacts = (customerId: string) => `/customers/${encodeURIComponent(customerId)}/contacts`;
const contact = (customerId: string, contactId: string) =>
  `${contacts(customerId)}/${encodeURIComponent(contactId)}`;

/** Ô để trống gửi `null` (BE lưu null, không lưu chuỗi rỗng). */
function bodyOf(values: CustomerContactValues) {
  const orNull = (value: string) => value.trim() || null;
  return {
    fullName: values.fullName.trim(),
    jobTitle: orNull(values.jobTitle),
    phone: orNull(values.phone),
    email: orNull(values.email),
    note: orNull(values.note),
    primary: values.primary,
  };
}

export async function listCustomerContacts(
  customerId: string,
  signal?: AbortSignal,
): Promise<CustomerContact[]> {
  const { data } = await api.get<unknown>(contacts(customerId), { signal });
  return customerContactListDtoSchema.parse(data ?? []);
}

export interface CreateContactInput {
  customerId: string;
  values: CustomerContactValues;
}
export async function createCustomerContact(input: CreateContactInput): Promise<CustomerContact> {
  const { data } = await api.post<unknown>(contacts(input.customerId), bodyOf(input.values));
  return customerContactDtoSchema.parse(data);
}

export interface UpdateContactInput extends CreateContactInput {
  contactId: string;
  version: number;
}
export async function updateCustomerContact(input: UpdateContactInput): Promise<CustomerContact> {
  const { data } = await api.put<unknown>(contact(input.customerId, input.contactId), {
    ...bodyOf(input.values),
    version: input.version,
  });
  return customerContactDtoSchema.parse(data);
}

export interface ContactRefInput {
  customerId: string;
  contactId: string;
}
export async function makeCustomerContactPrimary(input: ContactRefInput): Promise<CustomerContact> {
  const { data } = await api.post<unknown>(`${contact(input.customerId, input.contactId)}/primary`);
  return customerContactDtoSchema.parse(data);
}

export async function deleteCustomerContact(input: ContactRefInput): Promise<void> {
  await api.delete(contact(input.customerId, input.contactId));
}
