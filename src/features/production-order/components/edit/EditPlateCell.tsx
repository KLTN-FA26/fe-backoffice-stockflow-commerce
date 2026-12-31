"use client";

import { Controller, useWatch } from "react-hook-form";

import { PRODUCTION_PLATE_LABELS as P } from "@/constants/labels-plate-set";
import { PLATE_ACTION_LABELS } from "@/constants/labels-quote-costing";
import { PLATE_ACTIONS, PLATE_FEE_STATE_TONES } from "@/constants/quote-costing";

import { FORM_SELECT_CLASS } from "@/components/shared/form-control-classes";
import { fieldA11y } from "@/components/shared/FormField";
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
 * Ô "Khuôn" của dòng trong form sửa nháp: chip khuôn, và khi khuôn đang dùng ở xưởng khác (cùng xưởng đã đọc) thì
 * chọn chuyển khuôn sang hay làm khuôn mới tại đây (công ty chịu — BE REMAKE_PRODUCER; tiền BE lấy từ bảng giá khuôn).
 */
export function EditPlateCell({
  form,
  index,
  line,
  originalWorkshopId,
}: {
  form: UseFormReturn<ProductionOrderEditValues>;
  index: number;
  line:
    | Pick<ProductionOrderLine, "plate" | "plateHolderDiffers" | "plateInUseElsewhere" | "sku">
    | undefined;
  originalWorkshopId: string;
}) {
  const workshopId = useWatch({ control: form.control, name: "workshopId" });
  const offered = useWatch({ control: form.control, name: `lines.${index}.plateOffered` });
  const action = useWatch({ control: form.control, name: `lines.${index}.plateAction` });
  const actionId = `edit-line-${index}-plate-action`;
  if (!line) return null;
  const sameWorkshop = workshopId === originalWorkshopId;
  const choosing = offered && sameWorkshop;
  return (
    <div className="flex flex-col gap-1.5">
      {/* BE tính hai cờ này cho xưởng lúc mở form: đổi xưởng thì không còn đúng. */}
      <LinePlateChip
        line={{
          ...line,
          plateHolderDiffers: sameWorkshop && line.plateHolderDiffers,
          plateInUseElsewhere: sameWorkshop && line.plateInUseElsewhere,
        }}
      />
      {choosing && (
        <Controller
          control={form.control}
          name={`lines.${index}.plateAction`}
          render={({ field }) => (
            <Select
              value={field.value}
              onValueChange={(next) => {
                const picked = isPlateAction(next);
                if (picked) field.onChange(picked);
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
        <StatusTag tone={PLATE_FEE_STATE_TONES.BORNE} className="self-start">
          {P.companyBorne}
        </StatusTag>
      )}
    </div>
  );
}
