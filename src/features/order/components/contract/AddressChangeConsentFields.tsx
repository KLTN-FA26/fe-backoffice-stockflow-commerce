"use client";

import { useCallback } from "react";
import { Controller, useWatch } from "react-hook-form";

import { ADDRESS_CHANGE_LABELS as L } from "@/constants/labels-address-change";
import { WINDOW_CHANGE_LABELS } from "@/constants";
import { FormField, fieldA11y } from "@/components/shared/FormField";
import { MoneyInput } from "@/components/shared/MoneyInput";
import { Textarea } from "@/components/ui/textarea";

import { beginAddressEvidenceUpload } from "../../address-change-api";
import { addressEvidenceUploadErrorMessage } from "../../address-change-errors";
import { useAddressConsentMessages } from "../../address-change-queries";

import { RequiredMark } from "../FormFieldError";
import { useEvidenceUpload } from "../delivery-schedule/useEvidenceUpload";
import { WindowEvidenceFile } from "../delivery-schedule/WindowEvidenceFile";

import { ConsentMessagePicker } from "./ConsentMessagePicker";

import type { UseFormReturn } from "react-hook-form";
import type { AddressChangeFormValues } from "../../address-change-schemas";

const KINDS = [
  { kind: "file", label: L.evidence.kindFile },
  { kind: "message", label: L.evidence.kindMessage },
] as const;
const SET = { shouldValidate: true, shouldDirty: true } as const;

/**
 * What a change after signing adds to the address (AC1–AC3, HOP-DONG-API-2 §C3, E-BO6; QUYET-DINH C3): a note, the
 * customer's consent — one uploaded file (AC1, the direct-upload helper) or one of their chat messages (AC2) — and the
 * agreed surcharge before VAT (0 allowed). The FE adds no VAT: the BE taxes it as the order's shipping fee line.
 */
export function AddressChangeConsentFields({
  orderId,
  form,
}: {
  orderId: string;
  form: UseFormReturn<AddressChangeFormValues>;
}) {
  const { control, formState, register, setValue } = form;
  const errors = formState.errors;
  const [kind, messageId] = useWatch({ control, name: ["evidenceKind", "evidenceMessageId"] });
  const messages = useAddressConsentMessages(orderId, kind === "message");
  const onUploadId = useCallback(
    (uploadId: string) => setValue("evidenceUploadId", uploadId, SET),
    [setValue],
  );
  const upload = useEvidenceUpload(
    (declaration, signal) => beginAddressEvidenceUpload(orderId, declaration, signal),
    onUploadId,
    addressEvidenceUploadErrorMessage,
  );
  const evidenceError =
    kind === "file" ? errors.evidenceUploadId?.message : errors.evidenceMessageId?.message;

  return (
    <div className="space-y-3">
      <FormField id="address-note" label={L.note.label} required error={errors.note?.message}>
        <Textarea
          {...register("note")}
          {...fieldA11y("address-note", errors.note?.message)}
          rows={2}
          maxLength={1000}
          placeholder={L.note.placeholder}
        />
      </FormField>
      <fieldset className="border-border-default space-y-3 rounded-[var(--r-sm)] border p-3">
        <legend className="text-ink-secondary px-1 text-xs font-medium">
          {L.evidence.label} <RequiredMark />
        </legend>
        <div className="flex flex-wrap gap-x-4 gap-y-1.5">
          {KINDS.map((option) => (
            <label key={option.kind} className="flex cursor-pointer items-center gap-2">
              <input
                type="radio"
                name="address-evidence-kind"
                checked={kind === option.kind}
                onChange={() => setValue("evidenceKind", option.kind, { shouldDirty: true })}
                className="accent-brand"
              />
              <span className="text-ink-primary text-[0.8125rem]">{option.label}</span>
            </label>
          ))}
        </div>
        {kind === "file" ? (
          <>
            <WindowEvidenceFile
              upload={upload}
              inputId="address-evidence-file"
              describedBy="address-evidence-file-hint"
            />
            <p id="address-evidence-file-hint" className="text-ink-tertiary text-xs">
              {WINDOW_CHANGE_LABELS.file.hint}
            </p>
          </>
        ) : (
          <div className="grid gap-1.5">
            <label
              htmlFor="address-evidence-message"
              className="text-ink-secondary text-xs font-medium"
            >
              {L.evidence.messageLabel}
            </label>
            <ConsentMessagePicker
              id="address-evidence-message"
              label={L.evidence.messageLabel}
              messages={messages}
              value={messageId ?? ""}
              onChange={(next) => setValue("evidenceMessageId", next, SET)}
              hasError={!!evidenceError}
              describedBy="address-evidence-message-hint"
            />
            <p id="address-evidence-message-hint" className="text-ink-tertiary text-xs">
              {L.evidence.messageHint}
            </p>
          </div>
        )}
        {evidenceError && (
          <p role="alert" className="text-danger text-xs">
            {evidenceError}
          </p>
        )}
      </fieldset>
      <FormField
        id="address-surcharge"
        label={L.surcharge.label}
        required
        error={errors.surcharge?.message}
        hint={L.surcharge.hint}
      >
        <Controller
          control={control}
          name="surcharge"
          render={({ field }) => (
            <MoneyInput
              name={field.name}
              ref={field.ref}
              value={field.value}
              onChange={field.onChange}
              onBlur={field.onBlur}
              {...fieldA11y("address-surcharge", errors.surcharge?.message, true)}
            />
          )}
        />
      </FormField>
    </div>
  );
}
