"use client";

import { useEffect, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { BANK_LEDGER_ERROR_CODES, BANK_LEDGER_LIMITS } from "@/constants/bank-ledger";
import { BANK_LEDGER_LABELS } from "@/constants/labels-bank-ledger";

import { isStaleApiError, serverErrorMessage } from "@/lib/api/error-message";
import { todayIso } from "@/lib/date-range";

import { DatePicker } from "@/components/shared/DatePicker";
import { FormDialog, FormDialogBody } from "@/components/shared/FormDialog";
import { FormField, fieldA11y } from "@/components/shared/FormField";
import { FORM_INPUT_CLASS } from "@/components/shared/form-control-classes";
import { MoneyInput } from "@/components/shared/MoneyInput";
import { Input } from "@/components/ui/input";

import { openingInputSchema } from "../input-schemas";
import { useEnterOpeningBalance } from "../mutations";
import { useOpeningBalances } from "../queries";
import { openingOfDay } from "../selectors";

import type { OpeningFormOutput, OpeningFormValues } from "../input-schemas";

const L = BANK_LEDGER_LABELS.opening;
const FIELD = { day: "opening-day", balance: "opening-balance", note: "opening-note" } as const;

const earlier = (a: string, b: string) => (a <= b ? a : b);

function OpeningForm({ defaultDay, onClose }: { defaultDay: string; onClose: () => void }) {
  const [error, setError] = useState<string | null>(null);
  const openings = useOpeningBalances(true);
  const enter = useEnterOpeningBalance();
  const form = useForm<OpeningFormValues, unknown, OpeningFormOutput>({
    resolver: zodResolver(openingInputSchema),
    defaultValues: { day: earlier(defaultDay, todayIso()), balance: "", note: "" },
  });
  const { errors } = form.formState;
  const day = useWatch({ control: form.control, name: "day" });
  const existing = openingOfDay(openings.data, day);

  // Ngày đã có số dư → điền sẵn số dư và ghi chú đã nhập; tải lại sau khi người khác sửa (version đổi) thì điền số mới
  useEffect(() => {
    if (!existing) return;
    form.setValue("balance", String(existing.balance));
    form.setValue("note", existing.note ?? "");
  }, [existing, form]);

  const submit = form.handleSubmit((values) => {
    setError(null);
    enter.mutate(
      {
        day: values.day,
        balance: Number(values.balance),
        note: values.note === "" ? null : values.note,
        // Phiên bản đã thấy của đúng ngày này; ngày chưa ai nhập thì null
        version: existing?.version ?? null,
      },
      {
        onSuccess: onClose,
        onError: (failure) =>
          setError(
            isStaleApiError(failure)
              ? L.staleReloaded
              : serverErrorMessage(
                  failure,
                  { [BANK_LEDGER_ERROR_CODES.accountNotConfigured]: L.notConfigured },
                  L.saveFailed,
                ),
          ),
      },
    );
  });

  return (
    <FormDialogBody
      title={L.title}
      description={L.description}
      submitLabel={L.submit}
      canSubmit={openings.isSuccess}
      isPending={enter.isPending}
      error={error}
      onCancel={onClose}
      onSubmit={() => void submit()}
    >
      <FormField id={FIELD.day} label={L.day} required error={errors.day?.message} hint={L.dayHint}>
        <Controller
          control={form.control}
          name="day"
          render={({ field }) => (
            <DatePicker
              id={FIELD.day}
              value={field.value}
              onChange={field.onChange}
              max={todayIso()}
              quickKind="past"
              aria-invalid={errors.day ? true : undefined}
            />
          )}
        />
      </FormField>
      {existing && <p className="text-ink-secondary text-xs">{L.existing}</p>}
      <FormField id={FIELD.balance} label={L.balance} required error={errors.balance?.message}>
        <Controller
          control={form.control}
          name="balance"
          render={({ field }) => (
            <MoneyInput
              name={field.name}
              ref={field.ref}
              value={field.value}
              onChange={field.onChange}
              onBlur={field.onBlur}
              autoFocus
              echo
              {...fieldA11y(FIELD.balance, errors.balance?.message)}
            />
          )}
        />
      </FormField>
      <FormField id={FIELD.note} label={L.note} error={errors.note?.message}>
        <Input
          maxLength={BANK_LEDGER_LIMITS.noteMax}
          className={FORM_INPUT_CLASS}
          placeholder={L.notePlaceholder}
          autoComplete="off"
          {...fieldA11y(FIELD.note, errors.note?.message)}
          {...form.register("note")}
        />
      </FormField>
    </FormDialogBody>
  );
}

/** Nhập số dư đầu ngày theo sao kê: ngày + số dư + ghi chú; ngày đã có số dư thì nhập lại là thay (gửi kèm version đã thấy). */
export function OpeningDialog({
  open,
  defaultDay,
  onClose,
}: {
  open: boolean;
  defaultDay: string;
  onClose: () => void;
}) {
  return (
    <FormDialog open={open} onOpenChange={(next) => !next && onClose()}>
      {open && <OpeningForm defaultDay={defaultDay} onClose={onClose} />}
    </FormDialog>
  );
}
