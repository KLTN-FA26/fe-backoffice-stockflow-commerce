"use client";

import { Controller, useWatch } from "react-hook-form";

import { COST_SHEET_FORM_LABELS as F, COST_SHEET_LIMITS } from "@/constants/labels-cost-sheet";
import { DatePicker } from "@/components/shared/DatePicker";
import { FORM_INPUT_CLASS } from "@/components/shared/form-control-classes";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

import { normalizeSku } from "../../input-schemas";
import { formWithCandidate } from "../../selectors";
import { MONO, NOTE } from "../shared";
import { CopyCandidates } from "./CopyCandidates";
import { CostBreakEditor } from "./CostBreakEditor";

import type { UseFormReturn } from "react-hook-form";
import type { CostSheetFormValues } from "../../input-schemas";

/**
 * The fields of a cost sheet entry, shared by the dialog and the quote request's per-SKU card. `skuLocked`: the SKU is
 * fixed (a queue row, a SKU of the quote request, "Nhập bảng mới" of a sheet) and shown, not typed.
 */
export function CostSheetFormFields({
  form,
  idPrefix,
  today,
  skuLocked,
}: {
  form: UseFormReturn<CostSheetFormValues>;
  idPrefix: string;
  today: string;
  skuLocked: boolean;
}) {
  const { errors } = form.formState;
  const [rawSku, sourceSku, validFrom] = useWatch({
    control: form.control,
    name: ["sku", "sourceSku", "validFrom"],
  });
  const sku = normalizeSku(rawSku);

  return (
    <>
      <div className="space-y-1">
        <Label htmlFor={`${idPrefix}-sku`} className="text-ink-secondary text-xs font-medium">
          {F.sku}
        </Label>
        {skuLocked ? (
          <p id={`${idPrefix}-sku`} className={MONO}>
            {sku}
          </p>
        ) : (
          <>
            <Input
              id={`${idPrefix}-sku`}
              autoComplete="off"
              {...form.register("sku")}
              className={`${FORM_INPUT_CLASS} ${MONO}`}
            />
            <p className={NOTE}>{F.skuHint}</p>
          </>
        )}
        {errors.sku && <p className="text-danger text-xs">{errors.sku.message}</p>}
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1">
          <Label htmlFor={`${idPrefix}-from`} className="text-ink-secondary text-xs font-medium">
            {F.validFrom}
          </Label>
          <Controller
            control={form.control}
            name="validFrom"
            render={({ field }) => (
              <DatePicker
                id={`${idPrefix}-from`}
                value={field.value}
                onChange={(v) => {
                  field.onChange(v);
                  void form.trigger("validUntil");
                }}
                max={today}
                clearable
                quickKind="past"
              />
            )}
          />
          {errors.validFrom && <p className="text-danger text-xs">{errors.validFrom.message}</p>}
        </div>
        <div className="space-y-1">
          <Label htmlFor={`${idPrefix}-until`} className="text-ink-secondary text-xs font-medium">
            {F.validUntil}
          </Label>
          <Controller
            control={form.control}
            name="validUntil"
            render={({ field }) => (
              <DatePicker
                id={`${idPrefix}-until`}
                value={field.value}
                onChange={field.onChange}
                min={validFrom && validFrom > today ? validFrom : today}
                clearable
                quickKind="future"
              />
            )}
          />
          {errors.validUntil && <p className="text-danger text-xs">{errors.validUntil.message}</p>}
        </div>
        <p className={`${NOTE} col-span-2`}>{F.validityHint}</p>
      </div>
      {sku !== "" && (
        <CopyCandidates
          sku={sku}
          onPick={(candidate) =>
            form.reset(formWithCandidate(form.getValues(), candidate), { keepDefaultValues: true })
          }
        />
      )}
      {sourceSku && <p className={NOTE}>{F.copiedFrom(sourceSku)}</p>}
      <CostBreakEditor form={form} idPrefix={idPrefix} />
      <div className="space-y-1">
        <Label htmlFor={`${idPrefix}-note`} className="text-ink-secondary text-xs font-medium">
          {F.note}
        </Label>
        <Textarea
          id={`${idPrefix}-note`}
          rows={2}
          maxLength={COST_SHEET_LIMITS.textMax + 1}
          {...form.register("note")}
        />
        {errors.note && <p className="text-danger text-xs">{errors.note.message}</p>}
      </div>
    </>
  );
}
