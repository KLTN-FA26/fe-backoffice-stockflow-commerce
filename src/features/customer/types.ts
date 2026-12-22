import type { z } from "zod";

import type { customerContactDtoSchema, customerContactFormSchema } from "./contacts-schemas";
import type { creditPositionDtoSchema, creditProfileInputSchema } from "./credit-profile-schemas";
import type { customerOrderRowSchema, customerQuoteRowSchema } from "./documents-schemas";
import type {
  paymentInstallmentDtoSchema,
  paymentScheduleDtoSchema,
  paymentScheduleInputSchema,
} from "./payment-schedule-schemas";
import type { salesContactDtoSchema } from "./list-extras-schemas";
import type {
  creditProfileDtoSchema,
  customerCreateInputSchema,
  customerDtoSchema,
  customerStatusEntryDtoSchema,
  customerUpdateInputSchema,
  invitedCustomerDtoSchema,
  legalProfileDtoSchema,
  legalProfileInputSchema,
  portalActivationInputSchema,
  portalInvitationDtoSchema,
} from "./schemas";

export type Customer = z.infer<typeof customerDtoSchema>;
export type CustomerStatusEntry = z.infer<typeof customerStatusEntryDtoSchema>;
export type InvitedCustomer = z.infer<typeof invitedCustomerDtoSchema>;
export type PortalInvitation = z.infer<typeof portalInvitationDtoSchema>;
export type CreditProfile = z.infer<typeof creditProfileDtoSchema>;
export type CreditPosition = z.infer<typeof creditPositionDtoSchema>;
export type CreditProfileValues = z.infer<typeof creditProfileInputSchema>;
export type CustomerCreateValues = z.infer<typeof customerCreateInputSchema>;
/** Giá trị của form tạo khách trước khi parse (các ô mới có mặc định). */
export type CustomerCreateFormValues = z.input<typeof customerCreateInputSchema>;
export type CustomerUpdateValues = z.infer<typeof customerUpdateInputSchema>;
export type LegalProfile = z.infer<typeof legalProfileDtoSchema>;
export type LegalProfileValues = z.infer<typeof legalProfileInputSchema>;
export type PortalActivationValues = z.infer<typeof portalActivationInputSchema>;
export type CustomerQuoteRow = z.infer<typeof customerQuoteRowSchema>;
export type CustomerOrderRow = z.infer<typeof customerOrderRowSchema>;
export type SalesContact = z.infer<typeof salesContactDtoSchema>;
export type PaymentSchedule = z.infer<typeof paymentScheduleDtoSchema>;
export type PaymentInstallment = z.infer<typeof paymentInstallmentDtoSchema>;
export type PaymentScheduleValues = z.infer<typeof paymentScheduleInputSchema>;
export type CustomerContact = z.infer<typeof customerContactDtoSchema>;
export type CustomerContactValues = z.infer<typeof customerContactFormSchema>;
