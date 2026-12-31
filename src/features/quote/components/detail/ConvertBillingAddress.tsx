"use client";

import { QUOTE_FORM_LABELS } from "@/constants/labels-quote-form";

import { formatAddress } from "@/lib/references/customer-lookup";

import { SelectItem, SelectTrigger, SelectValue } from "@/components/shared/combobox-select";
import { FORM_SELECT_CLASS } from "@/components/shared/form-control-classes";
import { FormField } from "@/components/shared/FormField";
import { FormSelect } from "@/components/shared/FormSelect";
import { TitledSelectContent } from "@/components/shared/TitledSelectContent";

import type { CustomerAddressRef } from "@/lib/references/customer-lookup";

const C = QUOTE_FORM_LABELS.convert;
const ID = "convert-billing";
/** A select item has no empty value: stands for "" = the default billing address (the BE takes it). */
const DEFAULT_ADDRESS = "default";

/** Short words for the select: who receives it and where; the full address stands under the box, never cut. */
function shortAddress(address: CustomerAddressRef): string {
  return [
    address.recipientName,
    [address.wardName, address.provinceName].filter(Boolean).join(", "),
  ]
    .filter(Boolean)
    .join(", ");
}

/** The billing address the order will get: the picked one, else the default (or the only one) the BE takes. */
export function billingAddressOf(
  addresses: readonly CustomerAddressRef[],
  value: string,
): CustomerAddressRef | undefined {
  if (value) return addresses.find((address) => address.addressId === value);
  return (
    addresses.find((address) => address.defaultAddress) ??
    (addresses.length === 1 ? addresses[0] : undefined)
  );
}

/** Choosing the invoice address of the order among several; "" = the default one, which the BE takes by itself. */
export function ConvertBillingAddress({
  value,
  onChange,
  addresses,
}: {
  value: string;
  onChange: (value: string) => void;
  addresses: readonly CustomerAddressRef[];
}) {
  const fallback = addresses.find((address) => address.defaultAddress);
  const chosen = billingAddressOf(addresses, value);
  return (
    <FormField id={ID} label={C.billingLabel} hint={chosen ? formatAddress(chosen) : undefined}>
      <FormSelect
        value={value || DEFAULT_ADDRESS}
        onValueChange={(next) => onChange(next === DEFAULT_ADDRESS ? "" : next)}
      >
        <SelectTrigger
          id={ID}
          aria-describedby={chosen ? `${ID}-hint` : undefined}
          className={FORM_SELECT_CLASS}
        >
          <SelectValue />
        </SelectTrigger>
        <TitledSelectContent title={C.billingLabel}>
          <SelectItem value={DEFAULT_ADDRESS}>
            {fallback ? `Mặc định: ${shortAddress(fallback)}` : C.defaultAddress}
          </SelectItem>
          {addresses
            .filter((address) => !address.defaultAddress)
            .map((address) => (
              <SelectItem key={address.addressId} value={address.addressId}>
                {shortAddress(address)}
              </SelectItem>
            ))}
        </TitledSelectContent>
      </FormSelect>
    </FormField>
  );
}
