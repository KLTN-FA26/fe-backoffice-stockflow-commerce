"use client";

import { Controller, useWatch } from "react-hook-form";

import { PRODUCTION_LABELS } from "@/constants";

import { CheckboxField } from "@/components/shared/CheckboxField";
import { DatePicker } from "@/components/shared/DatePicker";
import { FORM_TEXTAREA_CLASS } from "@/components/shared/form-control-classes";
import { fieldA11y, FormField } from "@/components/shared/FormField";
import { Textarea } from "@/components/ui/textarea";

import { EditProducerField } from "./EditProducerField";

import type { UseFormReturn } from "react-hook-form";
import type { ProductionOrderEditValues } from "@/features/production-order/types";

const E = PRODUCTION_LABELS.edit;

/**
 * Phần đầu đơn của form sửa nháp: đơn vị sản xuất, ngày cần hàng, cờ duyệt mẫu + lý do tắt, ghi chú. Đơn theo phương án
 * đã khoá (`fromRoute`, HOP-DONG-API 18/12 §8.4): đơn vị sản xuất chỉ đọc — BE trả 409 PRODUCTION_ORDER_PRODUCER_FROM_ROUTE
 * nếu đổi; form vẫn gửi đơn vị hiện tại.
 */
export function EditHeaderFields({
  form,
  fromRoute = false,
  routeLabel,
}: {
  form: UseFormReturn<ProductionOrderEditValues>;
  fromRoute?: boolean;
  /** Tên đơn vị của bản ghi (mã · tên) — hiện khi chỉ đọc. */
  routeLabel?: string | null;
}) {
  const errors = form.formState.errors;
  const [sampleOn, byDefault] = useWatch({
    control: form.control,
    name: ["sampleApprovalRequired", "sampleRequiredByDefault"],
  });

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <EditProducerField form={form} fromRoute={fromRoute} routeLabel={routeLabel} />
      <Controller
        control={form.control}
        name="needByDate"
        render={({ field }) => (
          <FormField
            id="edit-need-by"
            label={E.needBy}
            required
            hint={E.needByHint}
            error={errors.needByDate?.message}
          >
            <DatePicker id="edit-need-by" value={field.value} onChange={field.onChange} />
          </FormField>
        )}
      />
      <CheckboxField
        control={form.control}
        name="sampleApprovalRequired"
        id="edit-sample"
        label={E.sample}
        className="sm:col-span-2"
        // BR-24: bật / tắt cờ đổi việc lý do có bắt buộc không → kiểm lại ô lý do
        onCheckedChange={() => void form.trigger("sampleWaiverReason")}
      />
      {!sampleOn && (
        <FormField
          id="edit-waiver"
          label={E.waiverReason}
          required={byDefault}
          hint={byDefault ? E.waiverHint : undefined}
          error={errors.sampleWaiverReason?.message}
          className="sm:col-span-2"
        >
          <Textarea
            {...fieldA11y("edit-waiver", errors.sampleWaiverReason?.message, byDefault)}
            rows={2}
            className={FORM_TEXTAREA_CLASS}
            {...form.register("sampleWaiverReason")}
          />
        </FormField>
      )}
      <FormField
        id="edit-note"
        label={E.note}
        error={errors.note?.message}
        className="sm:col-span-2"
      >
        <Textarea
          {...fieldA11y("edit-note", errors.note?.message)}
          rows={2}
          className={FORM_TEXTAREA_CLASS}
          {...form.register("note")}
        />
      </FormField>
    </div>
  );
}
