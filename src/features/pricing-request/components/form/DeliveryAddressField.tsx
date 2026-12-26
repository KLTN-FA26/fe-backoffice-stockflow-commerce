"use client";

import { useState } from "react";
import { Plus } from "lucide-react";

import { CUSTOMER_ADDRESS_PERMISSIONS } from "@/constants";
import { CUSTOMER_ADDRESS_DIALOG_LABELS } from "@/constants/labels-customer-address";
import { PRICING_REQUEST_FORM_LABELS as F } from "@/constants/labels-pricing-request-form";
import { useCan } from "@/lib/auth/components/Can";
import { formatAddress, useCustomerAddressOptions } from "@/lib/references/customer-lookup";

import { CustomerAddressDialog } from "@/components/backoffice/customer-address/CustomerAddressDialog";
import { FormField } from "@/components/shared/FormField";
import { OptionCombobox } from "@/components/shared/OptionCombobox";
import { Button } from "@/components/ui/button";

import type { CustomerAddressRef } from "@/lib/references/customer-lookup";

const ADDRESS_TEXT = {
  ariaLabel: F.address,
  placeholder: F.addressPick,
  search: F.addressSearch,
  loading: F.addressLoading,
  empty: F.addressEmpty,
  failed: F.addressFailed,
  retry: F.retry,
};

/**
 * Where the request is delivered: a SHIPPING address of the customer's book, or a new one typed here. The cost is worked
 * out for this address, so a new place has to be entered now, before the Accountant costs the request: the quote only
 * shows it. The caller keys this by customer, so an address added for one never shows for another.
 */
export function DeliveryAddressField({
  customerId,
  value,
  error,
  onChange,
}: {
  customerId: string;
  value: string;
  error?: string;
  onChange: (addressId: string) => void;
}) {
  // UI-only — Backend phải re-check (`customer-addresses:CREATE`, CustomerAddressController POST).
  const canCreate = useCan(CUSTOMER_ADDRESS_PERMISSIONS.create);
  const addresses = useCustomerAddressOptions(customerId || undefined, !!customerId);
  const [adding, setAdding] = useState(false);
  // Chosen as soon as it is saved, a moment before the book has reloaded with it.
  const [added, setAdded] = useState<CustomerAddressRef | null>(null);
  const book = addresses.data ?? [];
  const known = book.some((address) => address.addressId === added?.addressId);
  const options = (added && !known ? [...book, added] : book)
    .filter((address) => address.type === "SHIPPING")
    .map((address) => ({
      value: address.addressId,
      label: formatAddress(address),
      detail: address.phone,
    }));
  return (
    <FormField id="pricing-address" label={F.address} required error={error} className="col-span-2">
      <div className="flex min-w-0 items-start gap-2">
        <div className="min-w-0 flex-1">
          <OptionCombobox
            id="pricing-address"
            text={ADDRESS_TEXT}
            displayValue={options.find((option) => option.value === value)?.label ?? ""}
            options={options}
            loading={addresses.isPending && !!customerId}
            failed={addresses.isError}
            onRetry={() => void addresses.refetch()}
            hasError={!!error}
            onSelect={onChange}
            openOnClick
          />
        </div>
        {customerId && canCreate && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-9 shrink-0"
            onClick={() => setAdding(true)}
          >
            <Plus className="size-3.5" aria-hidden="true" /> {CUSTOMER_ADDRESS_DIALOG_LABELS.add}
          </Button>
        )}
      </div>
      {customerId && (
        <CustomerAddressDialog
          open={adding}
          onOpenChange={setAdding}
          customerId={customerId}
          onSaved={(address) => {
            setAdded(address);
            onChange(address.addressId);
          }}
        />
      )}
    </FormField>
  );
}
