"use client";

import { useState } from "react";

import { PRICING_REQUEST_FORM_LABELS as F } from "@/constants/labels-pricing-request-form";
import { PRICING_REQUEST_LIMITS } from "@/constants/quote-costing";
import { formatAddress, useCustomerAddressOptions } from "@/lib/references/customer-lookup";

import { DatePicker } from "@/components/shared/DatePicker";
import { FORM_INPUT_CLASS } from "@/components/shared/form-control-classes";
import { FormField } from "@/components/shared/FormField";
import { OptionCombobox } from "@/components/shared/OptionCombobox";
import { Input } from "@/components/ui/input";

import { batchDates, resizeBatches } from "../../selectors";
import { NoteFields } from "./NoteFields";

import type { PricingRequestFormValues } from "../../input-schemas";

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
 * Địa chỉ giao, số đợt (đổi số đợt chia lại dòng không còn khớp), ngày giao: một đợt → "Ngày giao mong muốn"; nhiều đợt →
 * ngày từng đợt, ngày đợt 1 chính là ngày mong muốn (BE `requireDates`). Ghi chú.
 */
export function DeliveryFields({
  form,
  errors,
  wish,
  onChange,
  onDateRejected,
}: {
  form: PricingRequestFormValues;
  errors: Record<string, string>;
  /** What the customer asked for (quote request): shown as a hint only. */
  wish?: string | null;
  onChange: (patch: Partial<PricingRequestFormValues>) => void;
  /** A date field holds typed text the form did not take (it got null / ""), or no longer does. */
  onDateRejected?: (key: string, rejected: boolean) => void;
}) {
  const addresses = useCustomerAddressOptions(form.customerId || undefined, !!form.customerId);
  // What is typed in "Số đợt" while it is focused: it may be empty for a moment, so erasing "1" and typing "3" gives 3,
  // not "13" (an empty field snapped straight back to 1 and the next digit landed beside it).
  const [batchText, setBatchText] = useState<string | null>(null);
  const options = (addresses.data ?? [])
    .filter((address) => address.type === "SHIPPING")
    .map((address) => ({
      value: address.addressId,
      label: formatAddress(address),
      detail: address.phone,
    }));
  return (
    <div className="grid grid-cols-2 gap-4">
      <FormField
        id="pricing-address"
        label={F.address}
        required
        error={errors.deliveryAddressId}
        className="col-span-2"
      >
        <OptionCombobox
          id="pricing-address"
          text={ADDRESS_TEXT}
          displayValue={
            options.find((option) => option.value === form.deliveryAddressId)?.label ?? ""
          }
          options={options}
          loading={addresses.isPending && !!form.customerId}
          failed={addresses.isError}
          onRetry={() => void addresses.refetch()}
          hasError={!!errors.deliveryAddressId}
          onSelect={(deliveryAddressId) => onChange({ deliveryAddressId })}
          openOnClick
        />
      </FormField>
      <FormField
        id="pricing-batches"
        label={F.batchCount}
        required
        error={errors.batchCount}
        hint={wish ?? undefined}
      >
        <Input
          className={FORM_INPUT_CLASS}
          id="pricing-batches"
          type="number"
          min={1}
          max={PRICING_REQUEST_LIMITS.maxBatches}
          value={batchText ?? form.batchCount}
          onBlur={() => setBatchText(null)}
          onChange={(event) => {
            setBatchText(event.target.value);
            const typed = Number(event.target.value);
            if (event.target.value === "" || !Number.isFinite(typed)) return;
            const batchCount = Math.min(PRICING_REQUEST_LIMITS.maxBatches, Math.max(1, typed));
            onChange({
              batchCount,
              lines: resizeBatches(form.lines, batchCount),
              deliveryDates: form.deliveryDates.slice(0, batchCount),
            });
          }}
        />
      </FormField>
      {form.batchCount <= 1 ? (
        <FormField
          id="pricing-date"
          label={F.requestedDate}
          error={errors.requestedDeliveryDate ?? errors.deliveryDates}
        >
          <DatePicker
            id="pricing-date"
            value={form.requestedDeliveryDate ?? ""}
            optional
            onRejectedChange={(rejected) => onDateRejected?.("requested", rejected)}
            quickKind="future"
            onChange={(value) => onChange({ requestedDeliveryDate: value || null })}
          />
        </FormField>
      ) : (
        // Several batches: batch 1's date is the requested date (one value, `batchDates`), so there is no second
        // "requested" picker that could disagree with it.
        <FormField
          id="pricing-dates"
          label={F.deliveryDates}
          error={errors.deliveryDates ?? errors.requestedDeliveryDate}
          className="col-span-2"
        >
          <div className="flex flex-wrap gap-2">
            {batchDates(form).map((day, batch) => (
              <DatePicker
                key={batch}
                id={batch === 0 ? "pricing-dates" : undefined}
                aria-label={F.dateOf(batch + 1)}
                className="w-44"
                optional
                onRejectedChange={(rejected) => onDateRejected?.(`batch-${batch}`, rejected)}
                quickKind="future"
                value={day}
                onChange={(value) => {
                  if (batch === 0) {
                    onChange({ requestedDeliveryDate: value || null });
                    return;
                  }
                  const dates = batchDates(form);
                  dates[batch] = value;
                  onChange({ deliveryDates: dates });
                }}
              />
            ))}
          </div>
        </FormField>
      )}
      <NoteFields form={form} errors={errors} onChange={onChange} />
    </div>
  );
}
