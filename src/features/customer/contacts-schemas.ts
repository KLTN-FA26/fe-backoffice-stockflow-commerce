import { z } from "zod";

import { CUSTOMER_CONTACT_LABELS } from "@/constants/labels-customer-contacts";

const V = CUSTOMER_CONTACT_LABELS.validation;

/** Một người liên hệ (HOP-DONG-API-B §B2, BE `CustomerContactResponse`). */
export const customerContactDtoSchema = z.object({
  contactId: z.string(),
  customerId: z.string(),
  fullName: z.string(),
  jobTitle: z.string().nullish(),
  phone: z.string().nullish(),
  email: z.string().nullish(),
  note: z.string().nullish(),
  primary: z.boolean(),
  version: z.number().int(),
});
export const customerContactListDtoSchema = z.array(customerContactDtoSchema);

/** Mẫu của BE `SaveCustomerContactRequest` — cùng luật ở FE để báo lỗi trước khi gửi. */
const PHONE = /^\+?[0-9][0-9 .()-]{5,30}$/;
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

const optional = (max: number, maxMessage: string, pattern?: RegExp, patternMessage?: string) =>
  z
    .string()
    .trim()
    .max(max, maxMessage)
    .refine((value) => !value || !pattern || pattern.test(value), patternMessage);

export const customerContactFormSchema = z
  .object({
    fullName: z.string().trim().min(1, V.fullName).max(200, V.fullNameMax),
    jobTitle: optional(100, V.jobTitleMax),
    phone: optional(32, V.phoneMax, PHONE, V.phone),
    email: optional(320, V.emailMax, EMAIL, V.email),
    note: optional(1000, V.noteMax),
    primary: z.boolean(),
  })
  // BE: phải có điện thoại hoặc email — báo ở ô điện thoại (ô đầu của hai ô)
  .refine((values) => !!values.phone || !!values.email, { path: ["phone"], message: V.reach });
