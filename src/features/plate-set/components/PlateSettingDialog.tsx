"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";

import { PLATE_SET_LABELS } from "@/constants/labels-plate-set";

import { FormDialog, FormDialogBody } from "@/components/shared/FormDialog";

import { settingInput } from "../input-schemas";
import { useUpdatePlateSetting } from "../mutations";
import { NumberField } from "./dialogs/fields";
import { showServerError } from "./dialogs/server-errors";

import type { PlateSetting, SettingBody, SettingValues } from "../types";

const S = PLATE_SET_LABELS.settings;

/** Báo trước hết hạn khuôn (BE `GET|PUT /plate-settings`): ai không có quyền sửa chỉ xem. */
export function PlateSettingDialog({
  setting,
  canUpdate,
  onClose,
}: {
  setting: PlateSetting;
  canUpdate: boolean;
  onClose: () => void;
}) {
  const save = useUpdatePlateSetting();
  const [error, setError] = useState<string | null>(null);
  const form = useForm<SettingValues, unknown, SettingBody>({
    resolver: zodResolver(settingInput),
    mode: "onChange",
    defaultValues: { expiryNoticeDays: String(setting.expiryNoticeDays) },
  });
  const submit = form.handleSubmit((body) => {
    setError(null);
    save.mutate(
      { ...body, version: setting.version },
      { onSuccess: onClose, onError: (e) => setError(showServerError(form, e)) },
    );
  });

  return (
    <FormDialog open onOpenChange={(open) => !open && !save.isPending && onClose()}>
      <FormDialogBody
        title={S.title}
        submitLabel={S.submit}
        canSubmit={form.formState.isValid && form.formState.isDirty}
        isPending={save.isPending}
        error={error}
        readOnly={!canUpdate}
        onSubmit={() => void submit()}
        onCancel={onClose}
      >
        <NumberField
          id="plate-setting-days"
          label={S.days}
          required
          error={form.formState.errors.expiryNoticeDays?.message}
          register={form.register("expiryNoticeDays")}
        />
      </FormDialogBody>
    </FormDialog>
  );
}
