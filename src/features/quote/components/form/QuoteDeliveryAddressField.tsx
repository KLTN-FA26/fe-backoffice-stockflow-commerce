"use client";

import { useState } from "react";
import { useWatch } from "react-hook-form";
import { Plus } from "lucide-react";

import { CUSTOMER_ADDRESS_PERMISSIONS } from "@/constants";
import { QUOTE_FORM_LABELS } from "@/constants/labels-quote-form";
import { Can, useCan } from "@/lib/auth";
import { formatAddress, useCustomerAddressOptions } from "@/lib/references/customer-lookup";
import { formatDeliveryAddress } from "@/features/quote/freight-selectors";
import { FormField } from "@/components/shared/FormField";
import { OptionCombobox } from "@/components/shared/OptionCombobox";
import { Button } from "@/components/ui/button";

import { QuoteAddressCreateDialog } from "./QuoteAddressCreateDialog";

import type { UseFormReturn } from "react-hook-form";
import type { CustomerAddressRef } from "@/lib/references/customer-lookup";
import type { QuoteDeliveryAddress, QuoteFormValues } from "@/features/quote/types";

const L = QUOTE_FORM_LABELS.deliveryAddress;
const ID = "quote-delivery-address";
const DIRTY = { shouldDirty: true, shouldValidate: true } as const;

/**
 * VC-7 (14 BR-38 mới, HOP-DONG-API shipping-fee-2026-12-01 §1.7): the delivery address of the quote — one of the
 * customer's SHIPPING addresses, or a new one typed here (saved into their book, then chosen). Choosing it also sets the
 * quote's province to the address's (the BE refuses another). The customer accepting the quote confirms this address
 * (VC-8). A saved quote whose book entry was deleted still shows its snapshot, marked, until Sales choose again.
 * UI-only — Backend phải re-check (`customer-addresses:READ` / `:CREATE`, 404 ADDRESS_NOT_FOUND, 422 …_INCOMPLETE).
 */
export function QuoteDeliveryAddressField({
  form,
  customerId,
  snapshot,
}: {
  form: UseFormReturn<QuoteFormValues>;
  customerId: string;
  /** The saved quote's address snapshot and the book entry it came from (null when deleted from the book). */
  snapshot?: { address: QuoteDeliveryAddress; addressId: string | null } | null;
}) {
  const canRead = useCan(CUSTOMER_ADDRESS_PERMISSIONS.read);
  const book = useCustomerAddressOptions(customerId || undefined, canRead);
  const [created, setCreated] = useState<CustomerAddressRef | null>(null);
  const [adding, setAdding] = useState(false);
  const value = useWatch({ control: form.control, name: "deliveryAddressId" }) ?? "";
  const error = form.formState.errors.deliveryAddressId?.message;
  const shipping = [
    ...(book.data ?? []).filter((address) => address.type === "SHIPPING"),
    ...(created && !book.data?.some((a) => a.addressId === created.addressId) ? [created] : []),
  ];
  const chosen = shipping.find((address) => address.addressId === value);
  const savedText =
    snapshot && (snapshot.addressId === null || snapshot.addressId === value)
      ? `${formatDeliveryAddress(snapshot.address)}${snapshot.addressId === null ? ` (${L.removedFromBook})` : ""}`
      : "";
  const display = chosen ? formatAddress(chosen) : value ? savedText : "";
  const choose = (address: CustomerAddressRef) => {
    form.setValue("deliveryAddressId", address.addressId, DIRTY);
    // §1.7: with an address, the quote's province is the address's.
    if (address.provinceCode) {
      form.setValue("deliveryProvinceCode", address.provinceCode, DIRTY);
      form.setValue("deliveryProvinceName", address.provinceName, DIRTY);
    }
  };
  const hint = !customerId
    ? L.needCustomer
    : !canRead
      ? L.noAccess
      : book.isSuccess && shipping.length === 0
        ? L.empty
        : !value && savedText
          ? savedText
          : !value
            ? QUOTE_FORM_LABELS.missing.field
            : undefined;

  return (
    <FormField id={ID} label={L.label} required error={error} hint={hint} className="md:col-span-2">
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <div className="min-w-0 flex-1">
          <OptionCombobox
            id={ID}
            openOnClick
            text={{
              ariaLabel: L.label,
              placeholder: L.placeholder,
              search: L.search,
              loading: L.loading,
              empty: L.none,
              failed: L.failed,
              retry: QUOTE_FORM_LABELS.addressDialog.retry,
            }}
            displayValue={display}
            options={shipping.map((address) => ({
              value: address.addressId,
              label: [address.recipientName, address.phone].filter(Boolean).join(" · "),
              detail: [address.line1, address.line2, address.wardName, address.provinceName]
                .filter(Boolean)
                .join(", "),
            }))}
            loading={book.isPending}
            failed={book.isError}
            onRetry={() => void book.refetch()}
            onSelect={(next) => {
              const address = shipping.find((option) => option.addressId === next);
              if (address) choose(address);
            }}
            onClear={() => form.setValue("deliveryAddressId", "", DIRTY)}
            disabled={!customerId || !canRead}
            hasError={!!error}
            describedBy={
              [error ? `${ID}-error` : null, hint ? `${ID}-hint` : null]
                .filter(Boolean)
                .join(" ") || undefined
            }
          />
        </div>
        {customerId && (
          <Can permission={CUSTOMER_ADDRESS_PERMISSIONS.create}>
            <Button type="button" variant="outline" size="sm" onClick={() => setAdding(true)}>
              <Plus className="size-3.5" aria-hidden="true" /> {L.add}
            </Button>
          </Can>
        )}
      </div>
      {customerId && (
        <QuoteAddressCreateDialog
          open={adding}
          onOpenChange={setAdding}
          customerId={customerId}
          onCreated={(address) => {
            setCreated(address);
            choose(address);
          }}
        />
      )}
    </FormField>
  );
}
