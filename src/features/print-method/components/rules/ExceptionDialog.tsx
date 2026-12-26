"use client";

import { useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import {
  PRINT_LAYOUTS,
  PRINT_MATRIX_LABELS as M,
  PRINT_RULES_LABELS as R,
  SEAM_MODE_LABELS,
  SEAM_MODES,
} from "@/constants";

import { layoutName } from "@/lib/domain/print-layout";

import { printMethodErrorMessage } from "@/features/print-method/errors";
import { usePrintMethods } from "@/features/print-method/queries";
import { useSaveVariantRule } from "@/features/print-method/rules-mutations";
import { ruleFormValues, toVariantRuleBody } from "@/features/print-method/rules-selectors";
import { variantRuleFormSchema } from "@/features/print-method/schemas-rules";

import { FormDialog, FormDialogBody } from "@/components/shared/FormDialog";
import { FORM_INPUT_CLASS } from "@/components/shared/form-control-classes";
import { TextField } from "@/components/shared/TextField";
import { Checkbox } from "@/components/ui/checkbox";

import { ChoiceField } from "./ChoiceField";

import type { VariantRuleForm, VariantRuleFormOutput } from "@/features/print-method/schemas-rules";
import type { VariantRule } from "@/features/print-method/types";

const NUM = `${FORM_INPUT_CLASS} tabular-nums`;

interface ExceptionProps {
  variantId: string;
  /** Hình dạng của quy cách này: hộp gọi tên kiểu vùng in theo mặt. */
  shape: string | null;
  rule: VariantRule | null;
  onClose: () => void;
}

function ExceptionForm({ variantId, shape, rule, onClose }: ExceptionProps) {
  const methods = usePrintMethods({ status: "ACTIVE" });
  const save = useSaveVariantRule();
  const [error, setError] = useState<string | null>(null);
  const form = useForm<VariantRuleForm, unknown, VariantRuleFormOutput>({
    resolver: zodResolver(variantRuleFormSchema),
    defaultValues: ruleFormValues(rule),
  });
  const allowed = useWatch({ control: form.control, name: "allowed" });
  const { errors } = form.formState;
  const field = (
    name:
      | "maxColours"
      | "frameWidthMm"
      | "frameHeightMm"
      | "seamGapMm"
      | "safeTopMm"
      | "safeBottomMm"
      | "safeSideMm"
      | "bleedMm",
    label: string,
  ) => (
    <TextField
      label={label}
      inputMode="decimal"
      className={NUM}
      error={errors[name]?.message}
      {...form.register(name)}
    />
  );
  const submit = form.handleSubmit((values) => {
    setError(null);
    save.mutate(toVariantRuleBody(values, variantId, rule), {
      onSuccess: onClose,
      onError: (failure) => setError(printMethodErrorMessage(failure)),
    });
  });
  const methodOptions = (methods.data ?? []).map((m) => ({
    value: m.id,
    label: `${m.name} · ${m.code}`,
  }));
  const layoutOptions = PRINT_LAYOUTS.map((value) => ({
    value,
    label: layoutName(shape, value),
  }));

  return (
    <FormDialogBody
      title={rule ? R.dialogEdit : R.dialogCreate}
      submitLabel={R.save}
      canSubmit
      isPending={save.isPending}
      error={error}
      onSubmit={() => void submit()}
      onCancel={onClose}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <ChoiceField
          control={form.control}
          name="printMethodId"
          label={R.method}
          options={methodOptions}
          disabled={rule != null}
          error={errors.printMethodId?.message}
        />
        <ChoiceField
          control={form.control}
          name="printLayout"
          label={R.layout}
          options={layoutOptions}
          disabled={rule != null}
          error={errors.printLayout?.message}
        />
      </div>
      <Controller
        control={form.control}
        name="allowed"
        render={({ field: box }) => (
          <label className="text-ink-primary flex items-center gap-2 text-[0.8125rem]">
            <Checkbox
              checked={box.value}
              onCheckedChange={(checked) => box.onChange(checked === true)}
            />
            {R.allowed}
          </label>
        )}
      />
      <p className="text-ink-tertiary text-xs">{allowed ? R.valuesHint : R.allowedHint}</p>
      {allowed && (
        <div className="grid gap-3 sm:grid-cols-2">
          {field("maxColours", M.maxColours)}
          {field("frameWidthMm", M.frameWidthMm)}
          {field("frameHeightMm", M.frameHeightMm)}
          <ChoiceField
            control={form.control}
            name="seamMode"
            label={M.seamMode}
            options={[
              { value: "", label: R.followMatrix },
              ...SEAM_MODES.map((value) => ({ value, label: SEAM_MODE_LABELS[value] ?? value })),
            ]}
          />
          {field("seamGapMm", M.seamGapMm)}
          {field("safeTopMm", M.safeTopMm)}
          {field("safeBottomMm", M.safeBottomMm)}
          {field("safeSideMm", M.safeSideMm)}
          {field("bleedMm", M.bleedMm)}
        </div>
      )}
      <TextField
        label={R.reason}
        className={FORM_INPUT_CLASS}
        error={errors.reason?.message}
        {...form.register("reason")}
      />
      <TextField
        label={R.note}
        className={FORM_INPUT_CLASS}
        error={errors.note?.message}
        {...form.register("note")}
      />
    </FormDialogBody>
  );
}

/** Thêm / sửa ngoại lệ theo quy cách (FE-02 §B3 `PUT /print-variant-rules`). Sửa: cách in + kiểu vùng in khoá. */
export function ExceptionDialog({ open, ...form }: ExceptionProps & { open: boolean }) {
  return (
    <FormDialog
      open={open}
      onOpenChange={(next) => !next && form.onClose()}
      className="sm:max-w-[640px]"
    >
      {open && <ExceptionForm {...form} />}
    </FormDialog>
  );
}
