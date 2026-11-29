"use client";

import { Controller, useWatch } from "react-hook-form";

import {
  PRODUCER_CHANNEL_LABELS,
  PRODUCER_CHANNELS,
  PRODUCER_STATUS_LABELS,
  PRODUCER_STATUSES,
  PRODUCTION_LABELS,
} from "@/constants";

import { FORM_INPUT_CLASS, FORM_TEXTAREA_CLASS } from "@/components/shared/form-control-classes";
import { fieldA11y, FormField } from "@/components/shared/FormField";
import { SegmentedControl } from "@/components/shared/SegmentedControl";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

import type { ReactNode } from "react";
import type { UseFormReturn } from "react-hook-form";
import type { ProducerFormValues } from "@/features/producer/types";

const F = PRODUCTION_LABELS.producer.form;

type TextName = "code" | "name" | "email" | "contactName" | "contactPhone" | "standardLeadDays";

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-3" aria-label={title}>
      <h3 className="text-ink-primary text-sm font-semibold">{title}</h3>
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
  const text = (
    name: TextName,
    label: string,
    opts: {
      required?: boolean;
      hint?: string;
      className?: string;
      disabled?: boolean;
      suffix?: string;
      inputMode?: "numeric" | "email" | "tel";
    } = {},
  ) => {
    const id = `producer-${name}`;
    const error = errors[name]?.message;
    const input = (
      <Input
        {...fieldA11y(id, error, Boolean(opts.hint))}
        autoComplete="off"
        inputMode={opts.inputMode}
        disabled={opts.disabled}
        className={`${FORM_INPUT_CLASS} ${opts.suffix ? "pr-12" : ""} ${opts.className ?? ""}`}
        {...form.register(name)}
      />
    );
    return (
      <FormField id={id} label={label} required={opts.required} hint={opts.hint} error={error}>
        {opts.suffix ? (
          <div className="relative">
            {input}
            <span
              aria-hidden
              className="text-ink-tertiary pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm"
            >
              {opts.suffix}
            </span>
          </div>
        ) : (
          input
        )}
      </FormField>
    );
  };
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
    <div className="space-y-5">
      <Group title={F.groupIdentity}>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
          {text("code", F.code, {
            required: !editing,
            disabled: editing,
            hint: editing ? undefined : F.codeHint,
            className: "font-[family-name:var(--font-mono)] uppercase",
          })}
          {text("name", F.name, { required: true })}
        </div>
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
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          {text("email", F.email, {
            required: channel === "EMAIL",
            hint: F.emailHint,
            inputMode: "email",
          })}
          {text("standardLeadDays", F.leadDays, {
            hint: F.leadDaysHint,
            suffix: F.daysSuffix,
            inputMode: "numeric",
            className: "text-right tabular-nums",
          })}
        </div>
      </Group>
      <Group title={F.groupContact}>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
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
