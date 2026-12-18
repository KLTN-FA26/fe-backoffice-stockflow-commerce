"use client";

import { QUOTE_FORM_LABELS } from "@/constants/labels-quote-form";
import { formatAddress } from "@/lib/references/customer-lookup";
import { formatDeliveryAddress } from "@/features/quote/delivery-selectors";
import { pinTagOf } from "@/components/backoffice/customer-address/AddressPinNotice";
import { FormField } from "@/components/shared/FormField";
import { FORM_SELECT_CLASS } from "@/components/shared/form-control-classes";
import { FormSelect } from "@/components/shared/FormSelect";
import { SelectItem, SelectTrigger, SelectValue } from "@/components/shared/combobox-select";
import { TitledSelectContent } from "@/components/shared/TitledSelectContent";
import { Notice } from "@/components/shared/Notice";

import type { CustomerAddressRef } from "@/lib/references/customer-lookup";
import type { QuoteDeliveryAddress } from "@/features/quote/types";

const C = QUOTE_FORM_LABELS.convert;
const ID = "convert-shipping";

/**
 * The order's delivery address at conversion (VC-8, 14 BR-38 mới; HOP-DONG-API shipping-fee-2026-12-01 §1.7, Q7):
 * - the quote has an address → it is the one the customer accepted: shown, not chosen; the request names none (another
 *   would be refused 409 QUOTE_DELIVERY_ADDRESS_FIXED). Changing it is the order's own address change, afterwards.
 * - a quote sent before the address existed → Sales choose one of the customer's SHIPPING addresses by hand; there is no
 *   default any more (422 QUOTE_CONVERSION_ADDRESS_REQUIRED without one), so nothing is preselected.
 */
export function ConvertShippingAddress({
  fixed,
  addresses,
  canRead,
  loading,
  failed,
  value,
  onChange,
}: {
  fixed: QuoteDeliveryAddress | null;
  addresses: readonly CustomerAddressRef[];
  /** Holds `customer-addresses:READ` — without it the book is not read, which is not a failed load. */
  canRead: boolean;
  loading: boolean;
  failed: boolean;
  value: string;
  onChange: (value: string) => void;
}) {
  if (fixed)
    return (
      <div className="flex min-w-0 flex-col gap-1">
        <span className="text-ink-secondary text-xs font-medium">{C.shippingLabel}</span>
        <p className="text-ink-primary text-[0.8125rem]">{formatDeliveryAddress(fixed)}</p>
        <p className="text-ink-tertiary text-xs">{C.fixedNote}</p>
      </div>
    );
  const chosen = addresses.find((address) => address.addressId === value);
  return (
    <div className="space-y-2">
      <Notice tone="warning">{C.legacyRequired}</Notice>
      {!canRead ? (
        <Notice tone="danger">{C.noAccess}</Notice>
      ) : failed ? (
        <Notice tone="danger">{C.loadFailed}</Notice>
      ) : !loading && addresses.length === 0 ? (
        <Notice tone="danger">{C.noShipping}</Notice>
      ) : (
        <FormField
          id={ID}
          label={C.shippingLabel}
          required
          hint={chosen ? formatAddress(chosen) : C.shippingMissing}
        >
          <FormSelect value={value} onValueChange={onChange}>
            <SelectTrigger id={ID} aria-describedby={`${ID}-hint`} className={FORM_SELECT_CLASS}>
              <SelectValue placeholder={C.shippingPlaceholder} />
            </SelectTrigger>
            <TitledSelectContent title={C.shippingLabel}>
              {addresses.map((address) => (
                <SelectItem key={address.addressId} value={address.addressId}>
                  {`${[address.recipientName, address.wardName, address.provinceName]
                    .filter(Boolean)
                    .join(" — ")} (${pinTagOf(address)})`}
                </SelectItem>
              ))}
            </TitledSelectContent>
          </FormSelect>
        </FormField>
      )}
    </div>
  );
}
