"use client";

import { useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { PRINT_SHAPE_LABELS, PRINT_SHAPES, PRINT_TYPE_LABELS as T } from "@/constants";

import { ApiError } from "@/lib/api/error";
import { usePrintMaterials } from "@/lib/references/print-materials";

import { PRINT_TYPE_FIELD_CODES, printTypeErrorMessage } from "@/features/print-method/errors";
import {
  useCreateProductType,
  useUpdateProductType,
} from "@/features/print-method/product-type-mutations";
import {
  productTypeCreateFormSchema,
  productTypeFormSchema,
  toProductTypeBody,
} from "@/features/print-method/schemas-product-type";

import { FIELD_LABEL_CLASS } from "@/components/shared/FormField";
import { FormDialog, FormDialogBody } from "@/components/shared/FormDialog";
import { FORM_INPUT_CLASS } from "@/components/shared/form-control-classes";
import { TextField } from "@/components/shared/TextField";
import { Checkbox } from "@/components/ui/checkbox";

import { ShapeField } from "./ShapeField";

import type {
  ProductTypeForm,
  ProductTypeFormOutput,
} from "@/features/print-method/schemas-product-type";
import type { PrintProductType } from "@/features/print-method/types";

function TypeForm({ type, onClose }: { type: PrintProductType | null; onClose: () => void }) {
  const creating = type == null;
  const create = useCreateProductType();
  const update = useUpdateProductType();
  const [error, setError] = useState<string | null>(null);
  const form = useForm<ProductTypeForm, unknown, ProductTypeFormOutput>({
    resolver: zodResolver(creating ? productTypeCreateFormSchema : productTypeFormSchema),
    defaultValues: {
      code: type?.code ?? "",
      shape: PRINT_SHAPES.find((shape) => shape === type?.shape) ?? "CUP",
      name: type?.name ?? "",
      sortOrder: type ? String(type.sortOrder) : "",
      materials: type?.materials ?? [],
      note: "",
    },
  });
  const shape = useWatch({ control: form.control, name: "shape" });
  // Chất liệu là dữ liệu (trang Chất liệu in, 2026-12-20): chất liệu đang dùng của hình dạng này, cộng chất liệu loại
  // đã có dù đã ngừng (BE giữ cho loại đã nhận nó).
  const materials = usePrintMaterials();
  const choices = (materials.data ?? []).filter(
    (m) => m.shape === shape && (m.status === "ACTIVE" || type?.materials.includes(m.code)),
  );
  const { errors } = form.formState;
  const fail = (failure: unknown) => {
    setError(printTypeErrorMessage(failure));
    if (!(failure instanceof ApiError)) return;
    const field = PRINT_TYPE_FIELD_CODES[failure.code];
    if (field) form.setError(field, { type: "server", message: printTypeErrorMessage(failure) });
  };
  const submit = form.handleSubmit((values) => {
    setError(null);
    const body = toProductTypeBody(values, type);
    if (creating) create.mutate(body, { onSuccess: onClose, onError: fail });
    else update.mutate({ id: type.id, body }, { onSuccess: onClose, onError: fail });
  });

  return (
    <FormDialogBody
      title={creating ? T.createTitle : T.editTitle(type.name)}
      submitLabel={creating ? T.create : T.save}
      canSubmit
      isPending={create.isPending || update.isPending}
      error={error}
      onSubmit={() => void submit()}
      onCancel={onClose}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        {creating && (
          <TextField
            label={T.code}
            hint={T.codeHint}
            className={FORM_INPUT_CLASS}
            error={errors.code?.message}
            {...form.register("code")}
          />
        )}
        <ShapeField control={form.control} disabled={!creating} />
        <TextField
          label={T.name}
          className={FORM_INPUT_CLASS}
          error={errors.name?.message}
          {...form.register("name")}
        />
        <TextField
          label={T.sortOrder}
          inputMode="numeric"
          className={FORM_INPUT_CLASS}
          error={errors.sortOrder?.message}
          {...form.register("sortOrder")}
        />
      </div>
      <fieldset className="space-y-1.5">
        <legend className={FIELD_LABEL_CLASS}>
          {T.materials} · {PRINT_SHAPE_LABELS[shape]}
        </legend>
        <Controller
          control={form.control}
          name="materials"
          render={({ field }) => (
            <div className="flex flex-wrap gap-x-4 gap-y-2">
              {choices.map(({ code: material, name }) => (
                <label
                  key={material}
                  className="text-ink-primary flex items-center gap-2 text-[0.8125rem]"
                >
                  <Checkbox
                    checked={field.value.includes(material)}
                    onCheckedChange={(checked) =>
                      field.onChange(
                        checked === true
                          ? [...field.value, material]
                          : field.value.filter((m) => m !== material),
                      )
                    }
                  />
                  {name}
                </label>
              ))}
            </div>
          )}
        />
        <p className="text-ink-tertiary text-xs">{T.materialsHint}</p>
        {errors.materials?.message && (
          <p role="alert" className="text-danger text-xs">
            {errors.materials.message}
          </p>
        )}
      </fieldset>
      <TextField
        label={T.note}
        className={FORM_INPUT_CLASS}
        error={errors.note?.message}
        {...form.register("note")}
      />
    </FormDialogBody>
  );
}

/** Tạo (`type` null) / sửa loại sản phẩm in (FE-02 §B2): mã + hình dạng chỉ khi tạo; chất liệu tự khớp theo hình dạng. */
export function TypeFormDialog({
  open,
  type,
  onClose,
}: {
  open: boolean;
  type: PrintProductType | null;
  onClose: () => void;
}) {
  return (
    <FormDialog open={open} onOpenChange={(next) => !next && onClose()}>
      {open && <TypeForm type={type} onClose={onClose} />}
    </FormDialog>
  );
}
