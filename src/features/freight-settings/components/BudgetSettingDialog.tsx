"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";

import { FREIGHT_ERROR_MESSAGES, FREIGHT_SETTINGS_LABELS as L } from "@/constants/labels-freight";
import { FREIGHT_NOTE_MAX } from "@/constants/numbers";

import { apiErrorMessage } from "@/lib/api/error-message";

import { FORM_INPUT_CLASS, FORM_TEXTAREA_CLASS } from "@/components/shared/form-control-classes";
import { FormDialog, FormDialogBody } from "@/components/shared/FormDialog";
import { FormField, fieldA11y } from "@/components/shared/FormField";
import { NumberInput } from "@/components/shared/NumberInput";
import { Textarea } from "@/components/ui/textarea";

import { useUpdateBudgetSetting } from "../mutations";
import { budgetSettingFormSchema } from "../schemas";
import { percentInput } from "../selectors";

import type { BudgetSetting, BudgetSettingFormOutput, BudgetSettingFormValues } from "../types";

const PERCENT = "%";

/**
 * Sửa % dự phòng của ước tính vận chuyển báo giá (VC-14, HOP-DONG-API §3.2 S2; ngưỡng duyệt vượt ngân sách đã bỏ — BE #569): 0..100, tối đa 2 chữ số thập phân, ghi chú
 * tuỳ chọn vào nhật ký. Gửi `version` đang xem — người khác vừa sửa → 409 OPTIMISTIC_LOCK, màn tải lại.
 */
export function BudgetSettingDialog({
  setting,
  onClose,
}: {
  setting: BudgetSetting;
  onClose: () => void;
}) {
  const update = useUpdateBudgetSetting();
  const [error, setError] = useState<string | null>(null);
  const form = useForm<BudgetSettingFormValues, unknown, BudgetSettingFormOutput>({
    resolver: zodResolver(budgetSettingFormSchema),
    mode: "onChange",
    defaultValues: {
      contingencyPercent: percentInput(setting.contingencyPercent),
      note: "",
    },
  });
  const { errors, isValid } = form.formState;
  const submit = form.handleSubmit((values) => {
    setError(null);
    update.mutate(
      { version: setting.version, ...values },
      { onSuccess: onClose, onError: (e) => setError(apiErrorMessage(e, FREIGHT_ERROR_MESSAGES)) },
    );
  });
  const percentField = (name: "contingencyPercent", label: string) => {
    const id = `freight-setting-${name}`;
    const message = errors[name]?.message;
    return (
      <FormField id={id} label={label} required error={message} hint={L.percentHint}>
        <NumberInput
          decimal
          keepRaw
          suffix={PERCENT}
          {...fieldA11y(id, message, true)}
          className={`${FORM_INPUT_CLASS} tabular-nums`}
          {...form.register(name)}
        />
      </FormField>
    );
  };

  return (
    <FormDialog open onOpenChange={(next) => !next && !update.isPending && onClose()}>
      <FormDialogBody
        title={L.editTitle}
        description={L.editDescription}
        submitLabel={L.save}
        canSubmit={isValid}
        isPending={update.isPending}
        error={error}
        onSubmit={() => void submit()}
        onCancel={onClose}
      >
        {percentField("contingencyPercent", L.contingency)}
        <FormField
          id="freight-setting-note"
          label={L.note}
          error={errors.note?.message}
          hint={L.noteHint}
        >
          <Textarea
            {...fieldA11y("freight-setting-note", errors.note?.message, true)}
            rows={2}
            maxLength={FREIGHT_NOTE_MAX}
            className={FORM_TEXTAREA_CLASS}
            {...form.register("note")}
          />
        </FormField>
      </FormDialogBody>
    </FormDialog>
  );
}
