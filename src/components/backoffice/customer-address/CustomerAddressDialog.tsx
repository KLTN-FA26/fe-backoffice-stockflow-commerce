"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { CUSTOMER_ADDRESS_DIALOG_LABELS as L } from "@/constants/labels-customer-address";
import { ApiError } from "@/lib/api/error";
import { serverErrorMessage } from "@/lib/api/error-message";
import {
  EMPTY_CUSTOMER_ADDRESS_FORM,
  customerAddressFormOf,
  customerAddressFormSchema,
  toSaveCustomerAddressBody,
} from "@/lib/references/customer-address-form";
import {
  useCreateCustomerAddress,
  useUpdateCustomerAddress,
} from "@/lib/references/customer-address-save";
import { salesOwnerErrorMessage } from "@/lib/references/sales-owner-access";
import { FormDialog, FormDialogBody } from "@/components/shared/FormDialog";

import { CustomerAddressFields } from "./CustomerAddressFields";

import type { Path } from "react-hook-form";
import type {
  CustomerAddressFormOutput,
  CustomerAddressFormValues,
} from "@/lib/references/customer-address-form";
import type { CustomerAddressRef } from "@/lib/references/customer-lookup";

const isFormField = (name: string): name is Path<CustomerAddressFormValues> =>
  name in EMPTY_CUSTOMER_ADDRESS_FORM;

interface CustomerAddressDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  customerId: string;
  /** Edit this book entry ("Ghim ngay": PUT, keeps its type, default flag and postal code); none → a new SHIPPING one. */
  address?: CustomerAddressRef | null;
  /** The saved address, as the book lists it — the caller chooses it. */
  onSaved: (address: CustomerAddressRef) => void;
}

function SaveForm({
  customerId,
  address,
  onClose,
  onSaved,
}: Omit<CustomerAddressDialogProps, "open" | "onOpenChange"> & { onClose: () => void }) {
  const [error, setError] = useState<string | null>(null);
  const create = useCreateCustomerAddress();
  const update = useUpdateCustomerAddress();
  const form = useForm<CustomerAddressFormValues, unknown, CustomerAddressFormOutput>({
    resolver: zodResolver(customerAddressFormSchema),
    defaultValues: address ? customerAddressFormOf(address) : EMPTY_CUSTOMER_ADDRESS_FORM,
    // Realtime (mode-a-backoffice "Validate realtime"): errors under the boxes as one types, save disabled until valid
    mode: "onChange",
  });
  const handlers = {
    onSuccess: (saved: CustomerAddressRef) => {
      onSaved(saved);
      onClose();
    },
    onError: (failure: unknown) => {
      // `SaveAddressRequest` and the form share their field names.
      const fields = failure instanceof ApiError ? Object.entries(failure.fieldErrors ?? {}) : [];
      for (const [name, message] of fields)
        if (isFormField(name)) form.setError(name, { type: "server", message });
      setError(salesOwnerErrorMessage(failure) ?? serverErrorMessage(failure));
    },
  };
  const submit = form.handleSubmit((values) => {
    setError(null);
    const body = toSaveCustomerAddressBody(values, address ?? undefined);
    if (address) update.mutate({ customerId, addressId: address.addressId, body }, handlers);
    else create.mutate({ customerId, body }, handlers);
  });
  return (
    <FormDialogBody
      title={address ? L.editTitle : L.title}
      description={L.description}
      submitLabel={L.submit}
      // An existing address opens valid; it may be saved as is (e.g. only a pin was set).
      canSubmit={form.formState.isValid}
      isPending={create.isPending || update.isPending}
      error={error}
      onCancel={onClose}
      onSubmit={() => void submit()}
    >
      <CustomerAddressFields form={form} />
    </FormDialogBody>
  );
}

/**
 * A SHIPPING address of the customer's book, typed or fixed by Sales (VC-7 HOP-DONG-API shipping-fee-2026-12-01 §1.7;
 * 17 §4.7 order address change): street with Goong suggestions and a map to pin the point (18 BR-13) — the point the
 * distance fee is priced from. Saved through `POST` / `PUT /customers/{customerId}/addresses` (`customer-addresses:CREATE`
 * / `:UPDATE` — UI-only, Backend phải re-check), then handed back to be chosen. The dialog renders through a portal, yet
 * React bubbles its events through the form it was opened from: its submit stops here, so saving never submits that form.
 */
export function CustomerAddressDialog({
  open,
  onOpenChange,
  customerId,
  address,
  onSaved,
}: CustomerAddressDialogProps) {
  return (
    <div className="contents" onSubmit={(event) => event.stopPropagation()}>
      <FormDialog open={open} onOpenChange={onOpenChange} className="sm:max-w-[640px]">
        {open && (
          <SaveForm
            key={address?.addressId ?? "new"}
            customerId={customerId}
            address={address}
            onClose={() => onOpenChange(false)}
            onSaved={onSaved}
          />
        )}
      </FormDialog>
    </div>
  );
}
