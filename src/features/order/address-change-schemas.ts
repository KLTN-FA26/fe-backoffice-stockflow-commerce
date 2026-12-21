/**
 * Address change form (AC3, HOP-DONG-API-2 §C3; docs 17 §4.7 BR-16; QUYET-DINH C3). One form, two shapes:
 * - **signed contract**: note required (≤ 1000), exactly one evidence (an uploaded file OR one of the customer's chat
 *   messages). No surcharge: the Accountant enters it afterwards (owner decision 18/12/2026, HOP-DONG-API-L6 §E).
 * - **no signed contract** (DRAFT order): the address only, as before; evidence must not be sent.
 * Checked again by the BE (400 ORDER_ADDRESS_CHANGE_EVIDENCE_REQUIRED / VALIDATION_FAILED).
 */

import { z } from "zod";

import { ORDER_SHIPPING_ADDRESS_LABELS } from "@/constants";
import { ADDRESS_CHANGE_LABELS as L } from "@/constants/labels-address-change";

const NOTE_MAX = 1000;

export const addressChangeFormSchema = z
  .object({
    /** Whether the order's contract is signed — set from the contract query, decides the shape. */
    signed: z.boolean(),
    shippingAddressId: z.string().trim().min(1, ORDER_SHIPPING_ADDRESS_LABELS.addressRequired),
    note: z.string().trim(),
    evidenceKind: z.enum(["file", "message"]),
    /** Set once the file is uploaded ("" while none / uploading). */
    evidenceUploadId: z.string(),
    evidenceMessageId: z.string(),
  })
  .superRefine((form, ctx) => {
    if (form.note.length > NOTE_MAX)
      ctx.addIssue({ code: "custom", path: ["note"], message: L.note.tooLong });
    if (!form.signed) return;
    // AC3 signed: note non-blank, exactly one evidence — `ck_order_address_change_consent`.
    if (!form.note) ctx.addIssue({ code: "custom", path: ["note"], message: L.note.required });
    if (form.evidenceKind === "file" && !form.evidenceUploadId)
      ctx.addIssue({
        code: "custom",
        path: ["evidenceUploadId"],
        message: L.evidence.fileRequired,
      });
    if (form.evidenceKind === "message" && !form.evidenceMessageId)
      ctx.addIssue({
        code: "custom",
        path: ["evidenceMessageId"],
        message: L.evidence.messageRequired,
      });
  });

export type AddressChangeFormValues = z.input<typeof addressChangeFormSchema>;
export type AddressChangeFormOutput = z.output<typeof addressChangeFormSchema>;

/** BE `ShippingAddressChangeRequest` (AC3). */
export interface ShippingAddressChangeBody {
  shippingAddressId: string;
  note?: string;
  evidenceUploadId?: string;
  evidenceMessageId?: string;
}

export const emptyAddressChangeForm = (signed: boolean): AddressChangeFormValues => ({
  signed,
  shippingAddressId: "",
  note: "",
  evidenceKind: "file",
  evidenceUploadId: "",
  evidenceMessageId: "",
});

/** Form → request body: exactly one evidence for a signed contract, nothing but the address otherwise. */
export function toAddressChangeBody(values: AddressChangeFormOutput): ShippingAddressChangeBody {
  if (!values.signed) return { shippingAddressId: values.shippingAddressId };
  return {
    shippingAddressId: values.shippingAddressId,
    note: values.note,
    ...(values.evidenceKind === "file"
      ? { evidenceUploadId: values.evidenceUploadId }
      : { evidenceMessageId: values.evidenceMessageId }),
  };
}
