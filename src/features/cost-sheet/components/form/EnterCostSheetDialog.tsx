"use client";

import { ADMIN_ROUTES } from "@/constants";
import { useRouter } from "next/navigation";

import { COST_SHEET_FORM_LABELS as F } from "@/constants/labels-cost-sheet";
import { FormDialog, FormDialogBody } from "@/components/shared/FormDialog";

import { emptyCostSheetForm, normalizeSku } from "../../input-schemas";
import { CostSheetFormFields } from "./CostSheetFormFields";
import { useCostSheetForm } from "./useCostSheetForm";

import type { CostSheetFormValues } from "../../input-schemas";

/**
 * "Tạo mới" / "Nhập giá vốn" / "Nhập bảng mới": one `POST /cost-sheets`. A saved sheet replaces the SKU's sheet in force
 * and may fulfil its request (BR-Q21); the page opens on the new sheet.
 */
export function EnterCostSheetDialog({
  sku,
  initial,
  replacing = false,
  stayOnSave = false,
  onClose,
}: {
  /** "" = typed in the dialog; a SKU = fixed. */
  sku: string;
  initial?: CostSheetFormValues;
  replacing?: boolean;
  /** The queue stays where it is (the next SKU waits); elsewhere the page opens on the new sheet. */
  stayOnSave?: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const fixed = normalizeSku(sku);
  const editor = useCostSheetForm({
    initial: initial ?? emptyCostSheetForm(fixed),
    onSaved: (sheet) => {
      onClose();
      if (!stayOnSave) router.push(ADMIN_ROUTES.costSheets.detail(sheet.id));
    },
  });

  return (
    <FormDialog open onOpenChange={(open) => !open && !editor.isPending && onClose()}>
      <FormDialogBody
        title={replacing ? F.replaceTitle : F.createTitle}
        submitLabel={F.save}
        canSubmit={editor.form.formState.isValid}
        isPending={editor.isPending}
        error={editor.error}
        onSubmit={() => void editor.submit()}
        onCancel={onClose}
      >
        <CostSheetFormFields
          form={editor.form}
          idPrefix="cost-enter"
          today={editor.today}
          skuLocked={fixed !== ""}
        />
      </FormDialogBody>
    </FormDialog>
  );
}
