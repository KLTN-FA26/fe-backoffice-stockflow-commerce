"use client";

import { Controller, useWatch } from "react-hook-form";

import {
  PRODUCER_CHANNEL_LABELS,
  PRODUCER_CHANNELS,
  PRODUCER_STATUS_LABELS,
  PRODUCER_STATUSES,
  PRODUCTION_LABELS,
} from "@/constants";

import { FORM_TEXTAREA_CLASS } from "@/components/shared/form-control-classes";
import { fieldA11y, FormField } from "@/components/shared/FormField";
import { SegmentedControl } from "@/components/shared/SegmentedControl";
import { Textarea } from "@/components/ui/textarea";

import { ProducerAddressField } from "./ProducerAddressField";
import { ProducerTextField } from "./ProducerTextField";

import type { ReactNode } from "react";
import type { UseFormReturn } from "react-hook-form";
import type { ProducerFormValues } from "@/features/producer/types";
import type { TextName, TextOptions } from "./ProducerTextField";

const F = PRODUCTION_LABELS.producer.form;

const ROW = "grid grid-cols-1 gap-x-4 gap-y-3 sm:grid-cols-2";

/** Một nhóm ô: tiêu đề nhỏ + vạch ngăn phía trên (trừ nhóm đầu), mọi hàng cùng lưới 2 cột bằng nhau. */
function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section
      className="space-y-3 border-t border-(--table-line) pt-4 first:border-t-0 first:pt-0"
      aria-label={title}
    >
      <h3 className="text-ink-secondary text-[0.8125rem] font-semibold">{title}</h3>
      {children}
    </section>
  );
}

/**
 * Ô của form đơn vị sản xuất, chia nhóm: thông tin đơn vị · cách nhận đơn · liên hệ · ghi chú. Mã chỉ nhập khi tạo;
 * trạng thái chỉ chọn khi sửa.
 */
export function ProducerFields({
  form,
  editing,
}: {
  form: UseFormReturn<ProducerFormValues>;
  editing: boolean;
}) {
  const errors = form.formState.errors;
  const channel = useWatch({ control: form.control, name: "channel" });
  const text = (name: TextName, label: string, opts: TextOptions = {}) => (
    <ProducerTextField form={form} name={name} label={label} {...opts} />
  );
  const select = <T extends string>(
    name: "channel" | "status",
    label: string,
    values: readonly T[],
    labels: Record<T, string>,
    hint?: string,
  ) => (
    <Controller
      control={form.control}
      name={name}
      render={({ field }) => (
        <FormField
          id={`producer-${name}`}
          label={label}
          required
          hint={hint}
          error={errors[name]?.message}
        >
          {/* 2 giá trị cố định: hiện sẵn cả hai, một lần bấm (UX audit S01-6) */}
          <SegmentedControl<string>
            {...fieldA11y(`producer-${name}`, errors[name]?.message, Boolean(hint))}
            label={label}
            value={field.value}
            onChange={(value) => field.onChange(value)}
            options={values.map((value) => ({ value, label: labels[value] }))}
            className="grid w-full grid-cols-2"
          />
        </FormField>
      )}
    />
  );

  return (
    // Màn thấp: thân form tự cuộn, nút Huỷ / Thêm luôn thấy
    <div className="-mr-1 max-h-[70vh] space-y-4 overflow-y-auto pr-1">
      <Group title={F.groupIdentity}>
        <div className={ROW}>
          {text("code", F.code, {
            required: !editing,
            disabled: editing,
            placeholder: F.codePlaceholder,
            className: "font-[family-name:var(--font-mono)] uppercase",
          })}
          {text("name", F.name, { required: true, placeholder: F.namePlaceholder })}
        </div>
        <ProducerAddressField form={form} />
        {editing &&
          select("status", F.status, PRODUCER_STATUSES, PRODUCER_STATUS_LABELS, F.statusHint)}
      </Group>
      <Group title={F.groupReceiving}>
        {select(
          "channel",
          F.channel,
          PRODUCER_CHANNELS,
          PRODUCER_CHANNEL_LABELS,
          channel === "EMAIL" ? F.channelEmailHint : F.channelPdfHint,
        )}
        <div className={ROW}>
          {text("email", F.email, {
            required: channel === "EMAIL",
            inputMode: "email",
            placeholder: F.emailPlaceholder,
          })}
          {text("standardLeadDays", F.leadDays, {
            suffix: F.daysSuffix,
            inputMode: "numeric",
            className: "tabular-nums",
          })}
        </div>
      </Group>
      <Group title={F.groupContact}>
        <div className={ROW}>
          {text("contactName", F.contactName)}
          {text("contactPhone", F.contactPhone, { inputMode: "tel" })}
        </div>
        <FormField id="producer-note" label={F.note} error={errors.note?.message}>
          <Textarea
            {...fieldA11y("producer-note", errors.note?.message)}
            rows={2}
            placeholder={F.notePlaceholder}
            className={FORM_TEXTAREA_CLASS}
            {...form.register("note")}
          />
        </FormField>
      </Group>
    </div>
  );
}
