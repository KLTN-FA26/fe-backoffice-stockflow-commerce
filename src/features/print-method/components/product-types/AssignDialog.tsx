"use client";

import { useState } from "react";

import { PRINT_TYPE_LABELS as T } from "@/constants";

import { printTypeErrorMessage } from "@/features/print-method/errors";
import { useAssignVariantType } from "@/features/print-method/product-type-mutations";

import { FIELD_LABEL_CLASS } from "@/components/shared/FormField";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { FORM_SELECT_CLASS } from "@/components/shared/form-control-classes";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/shared/combobox-select";

import type { PrintProductType, UnmatchedTemplate } from "@/features/print-method/types";

const ID = "print-assign-type";

/**
 * Gán tay quy cách của một mẫu vào loại sản phẩm in (FE-02 §B2 `PUT /print-variant-types/{variantId}`). Chỉ loại đang
 * dùng cùng hình dạng với model của mẫu (BE từ chối loại khác hình dạng / đã tắt).
 */
export function AssignDialog({
  row,
  types,
  onClose,
}: {
  row: UnmatchedTemplate;
  types: readonly PrintProductType[];
  onClose: () => void;
}) {
  const choices = types.filter(
    (type) => type.status === "ACTIVE" && (!row.shape || type.shape === row.shape),
  );
  const [typeId, setTypeId] = useState(choices[0]?.id ?? "");
  const [error, setError] = useState<string | null>(null);
  const assign = useAssignVariantType();
  return (
    <ConfirmDialog
      open
      onOpenChange={(next) => !next && !assign.isPending && onClose()}
      title={T.assignTitle(row.sku)}
      description={T.assignDescription}
      confirmLabel={T.assign}
      variant="default"
      loading={assign.isPending}
      closeOnConfirm={false}
      confirmDisabled={!typeId}
      error={error}
      onConfirm={() =>
        assign.mutate(
          { variantId: row.variantId, printProductTypeId: typeId },
          { onSuccess: onClose, onError: (failure) => setError(printTypeErrorMessage(failure)) },
        )
      }
    >
      {choices.length === 0 ? (
        <p className="text-ink-tertiary text-[0.8125rem]">{T.assignNoType}</p>
      ) : (
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={ID} className={FIELD_LABEL_CLASS}>
            {T.assignType}
          </Label>
          <Select value={typeId} onValueChange={setTypeId}>
            <SelectTrigger id={ID} className={FORM_SELECT_CLASS}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {choices.map((type) => (
                <SelectItem key={type.id} value={type.id}>
                  {type.name} · {type.code}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}
    </ConfirmDialog>
  );
}
