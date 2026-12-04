/**
 * Address change form (AC3, HOP-DONG-API-2 §C3; docs 17 §4.7 BR-16; QUYET-DINH C3). One form, two shapes:
 * - **signed contract**: note required (≤ 1000), exactly one evidence (an uploaded file OR one of the customer's chat
 *   messages), surcharge required — whole VND before VAT, 0 allowed, ≤ 999 999 999 999. The FE computes no VAT: the BE
 *   taxes the surcharge as the order's shipping fee line.
 * - **no signed contract** (DRAFT order): the address only, as before; evidence and surcharge must not be sent.
 * Checked again by the BE (400 ORDER_ADDRESS_CHANGE_EVIDENCE_REQUIRED / _SURCHARGE_REQUIRED / VALIDATION_FAILED).
 */

import { z } from "zod";

import { ORDER_SHIPPING_ADDRESS_LABELS } from "@/constants";
import { ADDRESS_CHANGE_LABELS as L } from "@/constants/labels-address-change";

const NOTE_MAX = 1000;
const SURCHARGE_MAX_DIGITS = 12;
const DIGITS = /^\d+$/;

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
    /** Whole VND digits ("" = not entered). */
    surcharge: z.string().trim(),
  })
  .superRefine((form, ctx) => {
    if (form.note.length > NOTE_MAX)
      ctx.addIssue({ code: "custom", path: ["note"], message: L.note.tooLong });
    if (!form.signed) return;
    // AC3 signed: note non-blank, exactly one evidence, surcharge present (0 allowed) — `ck_order_address_change_consent`.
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
    if (!DIGITS.test(form.surcharge))
      ctx.addIssue({ code: "custom", path: ["surcharge"], message: L.surcharge.required });
    else if (form.surcharge.replace(/^0+(?=\d)/, "").length > SURCHARGE_MAX_DIGITS)
      ctx.addIssue({ code: "custom", path: ["surcharge"], message: L.surcharge.tooLarge });
  });

export type AddressChangeFormValues = z.input<typeof addressChangeFormSchema>;
export type AddressChangeFormOutput = z.output<typeof addressChangeFormSchema>;

/** BE `ShippingAddressChangeRequest` (AC3). */
export interface ShippingAddressChangeBody {
  shippingAddressId: string;
  note?: string;
  evidenceUploadId?: string;
  evidenceMessageId?: string;
  /** Before VAT, whole VND. */
  surcharge?: number;
}

export const emptyAddressChangeForm = (signed: boolean): AddressChangeFormValues => ({
  signed,
  shippingAddressId: "",
  note: "",
  evidenceKind: "file",
  evidenceUploadId: "",
  evidenceMessageId: "",
  surcharge: "",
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
    surcharge: Number(values.surcharge),
  };
}
