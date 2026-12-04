"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { QUOTE_FORM_LABELS } from "@/constants/labels-quote-form";
import { ApiError } from "@/lib/api/error";
import { EMPTY_ADDRESS_FORM, toDeliveryAddressBody } from "@/features/quote/delivery-address-body";
import { quoteErrorMessage } from "@/features/quote/errors";
import { quoteAddressFormSchema } from "@/features/quote/form-schemas";
import { useCreateQuoteDeliveryAddress } from "@/features/quote/mutations";
import { FormDialog, FormDialogBody } from "@/components/shared/FormDialog";

import { QuoteAddressFields } from "./QuoteAddressFields";

import type { Path } from "react-hook-form";
import type {
  CreatedCustomerAddress,
  QuoteAddressFormOutput,
  QuoteAddressFormValues,
} from "@/features/quote/types";

const L = QUOTE_FORM_LABELS.addressDialog;
const isFormField = (name: string): name is Path<QuoteAddressFormValues> =>
  name in EMPTY_ADDRESS_FORM;

function CreateForm({
  customerId,
  onClose,
  onCreated,
}: {
  customerId: string;
  onClose: () => void;
  onCreated: (address: CreatedCustomerAddress) => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const create = useCreateQuoteDeliveryAddress();
  const form = useForm<QuoteAddressFormValues, unknown, QuoteAddressFormOutput>({
    resolver: zodResolver(quoteAddressFormSchema),
    defaultValues: EMPTY_ADDRESS_FORM,
    // Realtime (mode-a-backoffice "Validate realtime"): errors under the boxes as one types, "Lưu và chọn" disabled until valid
    mode: "onChange",
  });
  const submit = form.handleSubmit((values) => {
    setError(null);
    create.mutate(
      { customerId, body: toDeliveryAddressBody(values) },
      {
        onSuccess: (address) => {
          onCreated(address);
          onClose();
        },
        onError: (failure) => {
          // `SaveAddressRequest` and the form share their field names.
          const fields =
            failure instanceof ApiError ? Object.entries(failure.fieldErrors ?? {}) : [];
          for (const [name, message] of fields)
            if (isFormField(name)) form.setError(name, { type: "server", message });
          setError(quoteErrorMessage(failure));
        },
      },
    );
  });
  return (
    <FormDialogBody
      title={L.title}
      description={L.description}
      submitLabel={L.submit}
      canSubmit={form.formState.isValid}
      isPending={create.isPending}
      error={error}
      onCancel={onClose}
      onSubmit={() => void submit()}
    >
      <QuoteAddressFields form={form} />
    </FormDialogBody>
  );
}

/**
 * VC-7 (HOP-DONG-API shipping-fee-2026-12-01 §1.7): a new SHIPPING address typed on the quote — saved into the customer's
 * address book through `POST /customers/{customerId}/addresses`, then chosen for the quote. Opened only for holders of
 * `customer-addresses:CREATE` (UI-only — Backend phải re-check). The dialog renders through a portal, yet React bubbles
 * its events through the quote form: its submit stops here, so saving the address never submits the quote.
 */
export function QuoteAddressCreateDialog({
  open,
  onOpenChange,
  customerId,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  customerId: string;
  onCreated: (address: CreatedCustomerAddress) => void;
}) {
  return (
    <div className="contents" onSubmit={(event) => event.stopPropagation()}>
      <FormDialog open={open} onOpenChange={onOpenChange} className="sm:max-w-[640px]">
        {open && (
          <CreateForm
            customerId={customerId}
            onClose={() => onOpenChange(false)}
            onCreated={onCreated}
          />
        )}
      </FormDialog>
    </div>
  );
}
