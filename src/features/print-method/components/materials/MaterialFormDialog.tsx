"use client";

import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import {
  PRINT_MATERIAL_PAGE_LABELS as M,
  PRINT_MATERIAL_TONE_DETAILS,
  PRINT_MATERIAL_TONE_LABELS,
  PRINT_MATERIAL_TONES,
  PRINT_SHAPE_LABELS,
  PRINT_SHAPES,
} from "@/constants";

import { ApiError } from "@/lib/api/error";

import {
  PRINT_MATERIAL_FIELD_CODES,
  printMaterialErrorMessage,
} from "@/features/print-method/errors";
import { useCreateMaterial, useUpdateMaterial } from "@/features/print-method/material-mutations";
import {
  materialCreateFormSchema,
  materialEditFormSchema,
  toMaterialBody,
} from "@/features/print-method/schemas-material";

import { NoteField } from "@/components/backoffice/NoteField";
import { Alert } from "@/components/shared/Alert";
import { FormDialog, FormDialogBody } from "@/components/shared/FormDialog";
import { FORM_INPUT_CLASS } from "@/components/shared/form-control-classes";
import { TextField } from "@/components/shared/TextField";

import { MaterialChoiceField } from "./MaterialChoiceField";

import type { PrintMaterial } from "@/lib/references/print-materials";
import type { MaterialForm, MaterialFormOutput } from "@/features/print-method/schemas-material";

function MaterialFormBody({
  material,
  onClose,
}: {
  material: PrintMaterial | null;
  onClose: () => void;
}) {
  const creating = material == null;
  const create = useCreateMaterial();
  const update = useUpdateMaterial();
  const [error, setError] = useState<string | null>(null);
  const form = useForm<MaterialForm, unknown, MaterialFormOutput>({
    resolver: zodResolver(
      creating ? materialCreateFormSchema : materialEditFormSchema(material.tone),
    ),
    defaultValues: {
      code: material?.code ?? "",
      shape: PRINT_SHAPES.find((shape) => shape === material?.shape) ?? "CUP",
      name: material?.name ?? "",
      tone: material?.tone === "WHITE" || material?.tone === "DARK" ? material.tone : "OTHER",
      customerNote: material?.customerNote ?? "",
      sortOrder: material ? String(material.sortOrder) : "",
      note: "",
    },
  });
  const tone = useWatch({ control: form.control, name: "tone" });
  const toneChanged = !creating && tone !== material.tone;
  const { errors } = form.formState;
  const fail = (failure: unknown) => {
    setError(printMaterialErrorMessage(failure));
    if (!(failure instanceof ApiError)) return;
    const field = PRINT_MATERIAL_FIELD_CODES[failure.code];
    if (field)
      form.setError(field, { type: "server", message: printMaterialErrorMessage(failure) });
  };
  const submit = form.handleSubmit((values) => {
    setError(null);
    const body = toMaterialBody(values, material);
    if (creating) create.mutate(body, { onSuccess: onClose, onError: fail });
    else update.mutate({ id: material.id, body }, { onSuccess: onClose, onError: fail });
  });

  return (
    <FormDialogBody
      title={creating ? M.createTitle : M.editTitle(material.name)}
      submitLabel={creating ? M.create : M.save}
      canSubmit
      isPending={create.isPending || update.isPending}
      error={error}
      onSubmit={() => void submit()}
      onCancel={onClose}
    >
      {creating && (
        <TextField
          label={M.code}
          hint={M.codeHint}
          className={FORM_INPUT_CLASS}
          error={errors.code?.message}
          {...form.register("code")}
        />
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        <TextField
          label={M.name}
          className={FORM_INPUT_CLASS}
          error={errors.name?.message}
          {...form.register("name")}
        />
        <MaterialChoiceField
          control={form.control}
          name="shape"
          label={M.shape}
          options={PRINT_SHAPES}
          labels={PRINT_SHAPE_LABELS}
          hint={creating ? undefined : M.shapeHint}
          disabled={!creating}
        />
        <MaterialChoiceField
          control={form.control}
          name="tone"
          label={M.tone}
          options={PRINT_MATERIAL_TONES}
          labels={PRINT_MATERIAL_TONE_LABELS}
          details={PRINT_MATERIAL_TONE_DETAILS}
        />
        <TextField
          label={M.sortOrder}
          inputMode="numeric"
          className={FORM_INPUT_CLASS}
          error={errors.sortOrder?.message}
          {...form.register("sortOrder")}
        />
      </div>
      <NoteField
        id="print-material-customer-note"
        label={M.customerNote}
        rows={2}
        error={errors.customerNote?.message}
        register={form.register("customerNote")}
      />
      <p className="text-ink-tertiary -mt-2 text-xs">{M.customerNoteHint}</p>
      {toneChanged && <Alert tone="warning">{M.toneChanged}</Alert>}
      <NoteField
        id="print-material-note"
        label={M.note}
        rows={2}
        error={errors.note?.message}
        register={form.register("note")}
      />
    </FormDialogBody>
  );
}

/** Tạo (`material` null) / sửa chất liệu in: mã + "dùng cho" chỉ khi tạo; đổi nền cần lý do. */
export function MaterialFormDialog({
  open,
  material,
  onClose,
}: {
  open: boolean;
  material: PrintMaterial | null;
  onClose: () => void;
}) {
  return (
    <FormDialog open={open} onOpenChange={(next) => !next && onClose()}>
      {open && <MaterialFormBody material={material} onClose={onClose} />}
    </FormDialog>
  );
}
