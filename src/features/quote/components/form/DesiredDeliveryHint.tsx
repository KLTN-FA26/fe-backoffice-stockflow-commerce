"use client";

import { useWatch } from "react-hook-form";

import { DESIRED_DELIVERY_LABELS } from "@/constants/labels-contract-drafting";
import { formatDesiredDelivery } from "@/lib/format/delivery-window";
import { Button } from "@/components/ui/button";

import { useSourceRequest } from "../../source-request";

import type { UseFormReturn } from "react-hook-form";
import type { Quote, QuoteFormValues } from "@/features/quote/types";

/**
 * Ngày khách muốn giao của yêu cầu báo giá gốc (kế hoạch 2 §C), dưới ô số đợt giao: "Khách muốn giao N đợt: …"; số đợt
 * đang khác N thì có nút đặt theo khách (đổi số đợt chia lại thùng đều như khi gõ tay — `useBatchSplitReset`).
 */
export function DesiredDeliveryHint({
  form,
  quote,
}: {
  form: UseFormReturn<QuoteFormValues>;
  quote?: Quote;
}) {
  const { desiredDeliveryDates: dates } = useSourceRequest(quote);
  const batches = useWatch({ control: form.control, name: "plannedDeliveryBatches" });
  if (dates.length === 0) return null;
  const text =
    dates.length > 1
      ? formatDesiredDelivery(dates)
      : DESIRED_DELIVERY_LABELS.summary(1, [formatDesiredDelivery(dates) ?? ""]);
  return (
    <p className="text-ink-secondary flex flex-wrap items-center gap-x-2 text-xs">
      <span>{text}</span>
      {String(batches ?? "") !== String(dates.length) && (
        <Button
          type="button"
          variant="link"
          size="sm"
          className="text-accent-text h-auto p-0"
          onClick={() =>
            form.setValue("plannedDeliveryBatches", String(dates.length), {
              shouldDirty: true,
              shouldValidate: true,
            })
          }
        >
          {DESIRED_DELIVERY_LABELS.setBatches(dates.length)}
        </Button>
      )}
    </p>
  );
}
