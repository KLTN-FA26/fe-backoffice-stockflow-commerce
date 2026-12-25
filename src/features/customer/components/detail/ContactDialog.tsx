"use client";

import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { CUSTOMER_CONTACT_LABELS } from "@/constants/labels-customer-contacts";
import { apiFieldErrors } from "@/lib/api/error-message";
import {
  contactErrorMessage,
  useCreateContact,
  useUpdateContact,
} from "@/features/customer/contacts-mutations";
import { customerContactFormSchema } from "@/features/customer/contacts-schemas";
import { FormDialog, FormDialogBody } from "@/components/shared/FormDialog";
import { FORM_INPUT_CLASS, FormField, fieldA11y } from "@/components/shared/FormField";
import { Notice } from "@/components/shared/Notice";
import { FORM_TEXTAREA_CLASS } from "@/components/shared/form-control-classes";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

import type { CustomerContact, CustomerContactValues } from "@/features/customer/types";

const F = CUSTOMER_CONTACT_LABELS.form;
const FIELDS = ["fullName", "jobTitle", "phone", "email", "note"] as const;

function defaultsOf(contact: CustomerContact | null, first: boolean): CustomerContactValues {
  return {
    fullName: contact?.fullName ?? "",
    jobTitle: contact?.jobTitle ?? "",
    phone: contact?.phone ?? "",
    email: contact?.email ?? "",
    note: contact?.note ?? "",
    primary: contact?.primary ?? first,
  };
}

const isField = (name: string): name is (typeof FIELDS)[number] =>
  FIELDS.some((field) => field === name);

function ContactForm({
  customerId,
  contact,
  first,
  onClose,
}: {
  customerId: string;
  /** null = thêm mới. Bản mới nhất của danh sách: đổi version khi người khác vừa sửa. */
  contact: CustomerContact | null;
  /** Khách chưa có liên hệ nào: người này là chính, không bỏ được. */
  first: boolean;
  onClose: () => void;
}) {
  const [error, setError] = useState<string | null>(null);
  // Version của bản đang hiện trên các ô: danh sách tải lại sau 409 mang version mới nhưng các ô còn bản cũ, nên chỉ
  // gửi version đã mở cho tới khi người dùng chọn tải bản mới (không ghi đè thầm).
  const [openedVersion, setOpenedVersion] = useState(contact?.version ?? null);
  const stale = contact != null && contact.version !== openedVersion;
  const form = useForm<CustomerContactValues>({
    resolver: zodResolver(customerContactFormSchema),
    defaultValues: defaultsOf(contact, first),
  });
  const { errors } = form.formState;
  const primary = useWatch({ control: form.control, name: "primary" });
  const create = useCreateContact();
  const update = useUpdateContact();
  const pending = create.isPending || update.isPending;
  // Liên hệ chính đang có không bỏ dấu được tại đây (BE 409 PRIMARY_REQUIRED): đặt người khác làm chính
  const primaryLocked = first || contact?.primary === true;
  const field = (name: (typeof FIELDS)[number]) => ({
    ...form.register(name),
    ...fieldA11y(`contact-${name}`, errors[name]?.message),
  });

  const onError = (failure: unknown) => {
    const fields = Object.entries(apiFieldErrors(failure)).filter(([name]) => isField(name));
    fields.forEach(([name, message], index) => {
      if (isField(name))
        form.setError(name, { type: "server", message }, { shouldFocus: index === 0 });
    });
    if (fields.length === 0) setError(contactErrorMessage(failure));
  };

  const submit = form.handleSubmit((values) => {
    setError(null);
    if (contact && openedVersion != null)
      update.mutate(
        { customerId, contactId: contact.contactId, version: openedVersion, values },
        { onSuccess: onClose, onError },
      );
    else create.mutate({ customerId, values }, { onSuccess: onClose, onError });
  });

  const reloadLatest = () => {
    form.reset(defaultsOf(contact, first));
    setOpenedVersion(contact?.version ?? null);
    setError(null);
  };

  return (
    <FormDialogBody
      title={contact ? F.editTitle : F.addTitle}
      submitLabel={F.save}
      canSubmit={!stale}
      isPending={pending}
      error={error}
      onSubmit={() => void submit()}
      onCancel={onClose}
    >
      {stale && (
        <Notice tone="warning" live>
          <span>
            {F.stale}{" "}
            <Button
              type="button"
              variant="link"
              size="sm"
              className="h-auto p-0"
              onClick={reloadLatest}
            >
              {F.reload}
            </Button>
          </span>
        </Notice>
      )}
      <FormField id="contact-fullName" label={F.fullName} required error={errors.fullName?.message}>
        <Input
          {...field("fullName")}
          autoFocus
          maxLength={200}
          autoComplete="off"
          className={FORM_INPUT_CLASS}
        />
      </FormField>
      <FormField id="contact-jobTitle" label={F.jobTitle} error={errors.jobTitle?.message}>
        <Input {...field("jobTitle")} maxLength={100} className={FORM_INPUT_CLASS} />
      </FormField>
      <div className="grid grid-cols-2 gap-3">
        <FormField id="contact-phone" label={F.phone} error={errors.phone?.message}>
          <Input
            {...field("phone")}
            inputMode="tel"
            maxLength={32}
            autoComplete="off"
            className={FORM_INPUT_CLASS}
          />
        </FormField>
        <FormField id="contact-email" label={F.email} error={errors.email?.message}>
          <Input
            {...field("email")}
            inputMode="email"
            maxLength={320}
            autoComplete="off"
            className={FORM_INPUT_CLASS}
          />
        </FormField>
      </div>
      <FormField id="contact-note" label={F.note} error={errors.note?.message}>
        <Textarea {...field("note")} rows={2} maxLength={1000} className={FORM_TEXTAREA_CLASS} />
      </FormField>
      <label
        className="text-ink-primary flex w-fit items-center gap-2 text-[0.8125rem] font-medium"
        title={first ? F.primaryFixed : primaryLocked ? F.primaryKeep : F.primaryHint}
      >
        <Checkbox
          checked={primary}
          disabled={primaryLocked}
          onCheckedChange={(on) => form.setValue("primary", on === true, { shouldDirty: true })}
        />
        {F.primary}
      </label>
    </FormDialogBody>
  );
}

/** Thêm / sửa một người liên hệ (HOP-DONG-API-B §B2). */
export function ContactDialog({
  customerId,
  contact,
  first,
  open,
  onOpenChange,
}: {
  customerId: string;
  contact: CustomerContact | null;
  first: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <FormDialog open={open} onOpenChange={onOpenChange}>
      {open && (
        <ContactForm
          customerId={customerId}
          contact={contact}
          first={first}
          onClose={() => onOpenChange(false)}
        />
      )}
    </FormDialog>
  );
}
