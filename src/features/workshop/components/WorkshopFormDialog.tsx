"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { WORKSHOP_LABELS } from "@/constants";
import { ApiError } from "@/lib/api/error";

import { createBodyOf, updateInputOf, workshopFormValuesOf } from "@/features/workshop/api";
import { isStaleWorkshopError, workshopErrorMessage } from "@/features/workshop/errors";
import { useCreateWorkshop, useUpdateWorkshop } from "@/features/workshop/mutations";
import { workshopFormSchema } from "@/features/workshop/schemas";

import { FormDialog, FormDialogBody } from "@/components/shared/FormDialog";
import { toast } from "@/components/shared/Toast";

import { WorkshopPrintMethods } from "./WorkshopPrintMethods";
import { WorkshopTextField } from "./WorkshopTextField";
import { WorkshopWarehouseField } from "./WorkshopWarehouseField";

import type { Workshop, WorkshopFormValues } from "@/features/workshop/types";
import type { TextName, TextOptions } from "./WorkshopTextField";

const F = WORKSHOP_LABELS.form;
const SERVER_FIELDS = [
  "warehouseId",
  "code",
  "name",
  "managerName",
  "managerPhone",
  "standardLeadDays",
] as const;
/** Mã 409 nói về đúng một ô → hiện ngay ở ô đó. */
const FIELD_OF_CODE: Readonly<Record<string, "code" | "name" | "warehouseId">> = {
  WORKSHOP_CODE_TAKEN: "code",
  WORKSHOP_NAME_TAKEN: "name",
  WAREHOUSE_NOT_FOUND: "warehouseId",
};
const ROW = "grid grid-cols-1 gap-x-4 gap-y-3 sm:grid-cols-2";

/**
 * Thêm hoặc sửa xưởng (`POST` / `PUT /workshops`). Sửa gửi `version` đã đọc; người khác vừa sửa (409) thì danh sách đã tải
 * lại và hộp thoại đóng — không lưu đè lên bản họ vừa sửa.
 */
export function WorkshopFormDialog({
  workshop,
  onClose,
}: {
  workshop?: Workshop;
  onClose: () => void;
}) {
  return (
    <FormDialog open onOpenChange={(next) => !next && onClose()} className="sm:max-w-[640px]">
      <WorkshopForm workshop={workshop} onClose={onClose} />
    </FormDialog>
  );
}

function WorkshopForm({ workshop, onClose }: { workshop?: Workshop; onClose: () => void }) {
  const create = useCreateWorkshop();
  const update = useUpdateWorkshop();
  const [serverError, setServerError] = useState<string | null>(null);
  const form = useForm<WorkshopFormValues>({
    resolver: zodResolver(workshopFormSchema(Boolean(workshop))),
    mode: "onChange",
    defaultValues: workshopFormValuesOf(workshop),
  });

  const onError = (error: unknown) => {
    const message = workshopErrorMessage(error);
    if (workshop && isStaleWorkshopError(error)) {
      toast.error(F.notSaved(workshop.name), message);
      onClose();
      return;
    }
    setServerError(message);
    if (!(error instanceof ApiError)) return;
    const field = FIELD_OF_CODE[error.code];
    if (field) form.setError(field, { type: "server", message });
    for (const name of SERVER_FIELDS) {
      const fieldMessage = error.fieldErrors?.[name];
      if (fieldMessage) form.setError(name, { type: "server", message: fieldMessage });
    }
  };
  const submit = form.handleSubmit((values) => {
    setServerError(null);
    const handlers = { onSuccess: onClose, onError };
    if (workshop) update.mutate(updateInputOf(values, workshop), handlers);
    else create.mutate(createBodyOf(values), handlers);
  });
  const text = (name: TextName, label: string, options: TextOptions = {}) => (
    <WorkshopTextField form={form} name={name} label={label} {...options} />
  );

  return (
    <FormDialogBody
      title={workshop ? F.editTitle(workshop.name) : F.createTitle}
      submitLabel={workshop ? F.submitEdit : F.submitCreate}
      canSubmit={form.formState.isValid}
      isPending={create.isPending || update.isPending}
      error={serverError}
      onSubmit={() => void submit()}
      onCancel={onClose}
    >
      {/* Màn thấp: thân form tự cuộn, nút Huỷ / Thêm luôn thấy */}
      <div className="-mr-1 max-h-[70vh] space-y-3 overflow-y-auto pr-1">
        <WorkshopWarehouseField form={form} workshop={workshop} />
        <div className={ROW}>
          {text("code", F.code, {
            required: !workshop,
            disabled: Boolean(workshop),
            placeholder: F.codePlaceholder,
            className: "font-[family-name:var(--font-mono)] uppercase",
          })}
          {text("name", F.name, { required: true, placeholder: F.namePlaceholder })}
          {text("managerName", F.managerName)}
          {text("managerPhone", F.managerPhone, { inputMode: "tel" })}
          {text("standardLeadDays", F.leadDays, {
            suffix: F.daysSuffix,
            inputMode: "numeric",
            className: "tabular-nums",
          })}
        </div>
        <WorkshopPrintMethods form={form} workshop={workshop} />
      </div>
    </FormDialogBody>
  );
}
