"use client";

import { PRICING_REQUEST_FORM_LABELS as F } from "@/constants/labels-pricing-request-form";
import { PRICING_REQUEST_LIMITS } from "@/constants/quote-costing";
import { formatAddress, useCustomerAddressOptions } from "@/lib/references/customer-lookup";

import { FormField } from "@/components/shared/FormField";
import { OptionCombobox } from "@/components/shared/OptionCombobox";
import { Input } from "@/components/ui/input";

import { resizeBatches } from "../../selectors";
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

/** Địa chỉ giao, số đợt (đổi số đợt chia lại dòng không còn khớp), ngày mong muốn, ngày từng đợt, ghi chú. */
export function DeliveryFields({
  form,
  errors,
  wish,
  onChange,
}: {
  form: PricingRequestFormValues;
  errors: Record<string, string>;
  /** What the customer asked for (quote request): shown as a hint only. */
  wish?: string | null;
  onChange: (patch: Partial<PricingRequestFormValues>) => void;
}) {
  const addresses = useCustomerAddressOptions(form.customerId || undefined, !!form.customerId);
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
          id="pricing-batches"
          type="number"
          min={1}
          max={PRICING_REQUEST_LIMITS.maxBatches}
          value={form.batchCount}
          onChange={(event) => {
            const batchCount = Math.min(
              PRICING_REQUEST_LIMITS.maxBatches,
              Math.max(1, Number(event.target.value) || 1),
            );
            onChange({
              batchCount,
              lines: resizeBatches(form.lines, batchCount),
              deliveryDates: form.deliveryDates.slice(0, batchCount),
            });
          }}
        />
      </FormField>
      <FormField id="pricing-date" label={F.requestedDate} error={errors.requestedDeliveryDate}>
        <Input
          id="pricing-date"
          type="date"
          value={form.requestedDeliveryDate ?? ""}
          onChange={(event) => onChange({ requestedDeliveryDate: event.target.value || null })}
        />
      </FormField>
      {form.batchCount > 1 && (
        <FormField
          id="pricing-dates"
          label={F.deliveryDates}
          error={errors.deliveryDates}
          className="col-span-2"
        >
          <div className="flex flex-wrap gap-2">
            {Array.from({ length: form.batchCount }, (_, batch) => (
              <Input
                key={batch}
                aria-label={F.dateOf(batch + 1)}
                type="date"
                className="w-40"
                value={form.deliveryDates[batch] ?? ""}
                onChange={(event) => {
                  const dates = Array.from(
                    { length: form.batchCount },
                    (_, at) => form.deliveryDates[at] ?? "",
                  );
                  dates[batch] = event.target.value;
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
