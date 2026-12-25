import { cn } from "cn";
import { Minus, Plus } from "lucide-react";
import { Controller } from "react-hook-form";

import {
  INVENTORY_LABELS,
  INVENTORY_LIMITS,
  STOCK_ADJUSTMENT_DIRECTION_LABELS,
  STOCK_ADJUSTMENT_DIRECTIONS,
  STOCK_ADJUSTMENT_REASON_LABELS,
  STOCK_ADJUSTMENT_REQUEST_REASONS,
} from "@/constants/inventory";

import { FIELD_LABEL_CLASS } from "@/components/shared/FormField";
import { FORM_SELECT_CLASS, FORM_TEXTAREA_CLASS } from "@/components/shared/form-control-classes";
import { TitledSelectContent } from "@/components/shared/TitledSelectContent";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/shared/combobox-select";
import { Textarea } from "@/components/ui/textarea";

import { AdjustmentLpnField } from "./AdjustmentLpnField";

import type { UseFormReturn } from "react-hook-form";
import type { CreateAdjustmentInput } from "../types";

const LABEL_CLASS = FIELD_LABEL_CLASS;
const DIRECTION_ICON = { WRITE_OFF: Minus, RESTOCK: Plus } as const;

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} role="alert" className="text-danger text-xs">
      {message}
    </p>
  );
}

/**
 * Đề nghị điều chỉnh MỘT thùng (docs 20 §4.3): LPN, chiều, lý do, ghi chú. Không có số lượng — thùng được
 * ghi giảm / nạp lại nguyên thùng (BR-14). Chiều chỉ có 2 giá trị → hiện sẵn 2 lựa chọn, không giấu trong select.
 */
export function AdjustmentFields({ form }: { form: UseFormReturn<CreateAdjustmentInput> }) {
  const {
    register,
    formState: { errors },
  } = form;
  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="adjustment-lpn" className={LABEL_CLASS}>
          <span>
            {INVENTORY_LABELS.lpn} <span className="text-danger">*</span>
          </span>
        </Label>
        <Controller
          control={form.control}
          name="lpn"
          render={({ field }) => (
            <AdjustmentLpnField
              value={field.value ?? ""}
              onChange={(lpn) => field.onChange(lpn.slice(0, INVENTORY_LIMITS.lpnLength))}
              onBlur={field.onBlur}
              hasError={Boolean(errors.lpn)}
            />
          )}
        />
        <FieldError id="lpn-error" message={errors.lpn?.message} />
      </div>
      <div className="space-y-1.5">
        <span id="adjustment-direction-label" className={LABEL_CLASS}>
          {INVENTORY_LABELS.direction} <span className="text-danger">*</span>
        </span>
        <Controller
          control={form.control}
          name="direction"
          render={({ field }) => (
            <div
              role="radiogroup"
              aria-labelledby="adjustment-direction-label"
              aria-describedby="direction-error"
              className="grid grid-cols-2 gap-2"
            >
              {STOCK_ADJUSTMENT_DIRECTIONS.map((direction) => {
                const checked = field.value === direction;
                const Icon = DIRECTION_ICON[direction];
                return (
                  <button
                    key={direction}
                    type="button"
                    role="radio"
                    aria-checked={checked}
                    onClick={() => field.onChange(direction)}
                    onBlur={field.onBlur}
                    className={cn(
                      "border-border-default bg-bg-surface text-ink-primary hover:bg-bg-muted focus-visible:ring-brand/20 flex h-10 items-center gap-2 rounded-(--field-radius) border px-3 text-left text-sm transition-colors focus-visible:ring-3 focus-visible:outline-none",
                      checked && "border-brand ring-brand/10 font-medium ring-2",
                    )}
                  >
                    <span
                      className={cn(
                        "bg-bg-muted text-ink-secondary flex size-5 shrink-0 items-center justify-center rounded-full",
                        checked && "bg-brand text-ink-inverse",
                      )}
                    >
                      <Icon className="size-3" aria-hidden />
                    </span>
                    {STOCK_ADJUSTMENT_DIRECTION_LABELS[direction]}
                  </button>
                );
              })}
            </div>
          )}
        />
        <FieldError id="direction-error" message={errors.direction?.message} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="adjustment-reason" className={LABEL_CLASS}>
          <span>
            {INVENTORY_LABELS.adjustmentReason} <span className="text-danger">*</span>
          </span>
        </Label>
        <Controller
          control={form.control}
          name="reason"
          render={({ field }) => (
            <Select
              value={field.value ?? ""}
              onValueChange={async (value) => {
                field.onChange(value);
                await form.trigger(["reason", "note"]);
              }}
            >
              <SelectTrigger
                id="adjustment-reason"
                onBlur={field.onBlur}
                aria-invalid={Boolean(errors.reason)}
                aria-describedby="reason-error"
                className={FORM_SELECT_CLASS}
              >
                <SelectValue placeholder={INVENTORY_LABELS.chooseReason} />
              </SelectTrigger>
              <TitledSelectContent title={INVENTORY_LABELS.adjustmentReason}>
                {STOCK_ADJUSTMENT_REQUEST_REASONS.map((reason) => (
                  <SelectItem key={reason} value={reason}>
                    {STOCK_ADJUSTMENT_REASON_LABELS[reason]}
                  </SelectItem>
                ))}
              </TitledSelectContent>
            </Select>
          )}
        />
        <FieldError id="reason-error" message={errors.reason?.message} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="adjustment-note" className={LABEL_CLASS}>
          {INVENTORY_LABELS.note}
        </Label>
        <Textarea
          className={`${FORM_TEXTAREA_CLASS} min-h-20`}
          id="adjustment-note"
          {...register("note")}
          maxLength={INVENTORY_LIMITS.noteLength}
          aria-invalid={Boolean(errors.note)}
          aria-describedby="note-error"
        />
        <FieldError id="note-error" message={errors.note?.message} />
      </div>
    </div>
  );
}
