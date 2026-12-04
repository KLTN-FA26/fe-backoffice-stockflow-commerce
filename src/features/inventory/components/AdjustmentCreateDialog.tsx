"use client";

import { INVENTORY_LABELS } from "@/constants/inventory";

import { FormDialog, FormDialogBody } from "@/components/shared/FormDialog";

import { useAdjustmentCreateForm } from "./AdjustmentCreate";
import { AdjustmentFields } from "./AdjustmentFields";

import type { StockAdjustment } from "../types";

/** Modal "Tạo mới" của danh sách điều chỉnh tồn — cùng form với trang tạo, không chuyển trang. */
export function AdjustmentCreateDialog({
  open,
  onOpenChange,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: (adjustment: StockAdjustment) => void;
}) {
  return (
    <FormDialog open={open} onOpenChange={onOpenChange} className="sm:max-w-[640px]">
      {/* Radix unmount nội dung khi đóng → form reset mỗi lần mở */}
      <CreateBody onCancel={() => onOpenChange(false)} onCreated={onCreated} />
    </FormDialog>
  );
}

function CreateBody({
  onCancel,
  onCreated,
}: {
  onCancel: () => void;
  onCreated: (adjustment: StockAdjustment) => void;
}) {
  const { form, mutation, submit } = useAdjustmentCreateForm({}, onCreated);
  return (
    <FormDialogBody
      title={INVENTORY_LABELS.createAdjustment}
      submitLabel={INVENTORY_LABELS.submitAdjustment}
      canSubmit={form.formState.isValid}
      isPending={mutation.isPending}
      error={form.formState.errors.root?.message ?? null}
      onSubmit={submit}
      onCancel={onCancel}
    >
      <fieldset disabled={mutation.isPending} className="m-0 min-w-0 border-0 p-0">
        <AdjustmentFields form={form} />
      </fieldset>
    </FormDialogBody>
  );
}
