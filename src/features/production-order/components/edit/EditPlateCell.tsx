"use client";

import { Controller, useWatch } from "react-hook-form";

import { PRODUCTION_PLATE_LABELS as P } from "@/constants/labels-plate-set";
import { PLATE_ACTION_LABELS } from "@/constants/labels-quote-costing";
import { PLATE_ACTIONS, PLATE_FEE_STATE_TONES } from "@/constants/quote-costing";

import { FORM_INPUT_CLASS, FORM_SELECT_CLASS } from "@/components/shared/form-control-classes";
import { fieldA11y } from "@/components/shared/FormField";
import { MoneyInput } from "@/components/shared/MoneyInput";
import { StatusTag } from "@/components/shared/StatusTag";
import {
  Select,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/shared/combobox-select";
import { TitledSelectContent } from "@/components/shared/TitledSelectContent";

import { LinePlateChip } from "../plate/LinePlateChip";

import type { UseFormReturn } from "react-hook-form";
import type {
  ProductionOrderEditValues,
  ProductionOrderLine,
} from "@/features/production-order/types";

const isPlateAction = (value: string) => PLATE_ACTIONS.find((action) => action === value);

/**
 * Ô "Khuôn" của dòng trong form sửa nháp: chip khuôn, và khi khuôn đang dùng ở nhà in khác (cùng đơn vị đã đọc) thì
 * chọn chuyển khuôn sang hay làm khuôn mới tại đây kèm chi phí (công ty chịu — BE REMAKE_PRODUCER).
 */
export function EditPlateCell({
  form,
  index,
  line,
  originalProducerId,
}: {
  form: UseFormReturn<ProductionOrderEditValues>;
  index: number;
  line: Pick<ProductionOrderLine, "plate" | "plateHolderDiffers" | "sku"> | undefined;
  originalProducerId: string;
}) {
  const producerId = useWatch({ control: form.control, name: "producerId" });
  const offered = useWatch({ control: form.control, name: `lines.${index}.plateOffered` });
  const action = useWatch({ control: form.control, name: `lines.${index}.plateAction` });
  const costError = form.formState.errors.lines?.[index]?.plateCost?.message;
  const actionId = `edit-line-${index}-plate-action`;
  const costId = `edit-line-${index}-plate-cost`;
  if (!line) return null;
  const choosing = offered && producerId === originalProducerId;
  return (
    <div className="flex flex-col gap-1.5">
      <LinePlateChip line={line} />
      {choosing && (
        <Controller
          control={form.control}
          name={`lines.${index}.plateAction`}
          render={({ field }) => (
            <Select
              value={field.value}
              onValueChange={(next) => {
                const picked = isPlateAction(next);
                if (!picked) return;
                field.onChange(picked);
                if (picked === "TRANSFER")
                  form.setValue(`lines.${index}.plateCost`, "", { shouldValidate: true });
              }}
            >
              <SelectTrigger
                {...fieldA11y(actionId)}
                aria-label={`${P.choice} ${line.sku}`}
                className={FORM_SELECT_CLASS}
              >
                <SelectValue />
              </SelectTrigger>
              <TitledSelectContent title={P.choice}>
                {PLATE_ACTIONS.map((value) => (
                  <SelectItem key={value} value={value}>
                    {PLATE_ACTION_LABELS[value]}
                  </SelectItem>
                ))}
              </TitledSelectContent>
            </Select>
          )}
        />
      )}
      {choosing && action === "NEW_AT_PRODUCER" && (
        <div className="flex items-center justify-between gap-2">
          <label htmlFor={costId} className="text-muted-foreground text-xs">
            {P.costCaption}
          </label>
          <StatusTag tone={PLATE_FEE_STATE_TONES.BORNE}>{P.companyBorne}</StatusTag>
        </div>
      )}
      {choosing && action === "NEW_AT_PRODUCER" && (
        <Controller
          control={form.control}
          name={`lines.${index}.plateCost`}
          render={({ field }) => (
            <MoneyInput
              {...fieldA11y(costId, costError)}
              aria-label={`${P.newCost} ${line.sku}`}
              value={field.value}
              onChange={field.onChange}
              onBlur={field.onBlur}
              className={FORM_INPUT_CLASS}
            />
          )}
        />
      )}
      {choosing && action === "NEW_AT_PRODUCER" && costError && (
        <p id={`${costId}-error`} role="alert" className="text-danger text-xs">
          {costError}
        </p>
      )}
    </div>
  );
}
