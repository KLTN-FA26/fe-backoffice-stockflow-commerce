"use client";

import { Plus, Trash2 } from "lucide-react";
import { useFieldArray } from "react-hook-form";

import { COST_SHEET_FORM_LABELS as F, COST_SHEET_LIMITS } from "@/constants/labels-cost-sheet";
import { FORM_INPUT_CLASS } from "@/components/shared/form-control-classes";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { emptyBreak } from "../../input-schemas";
import { NOTE } from "../shared";

import type { UseFormReturn } from "react-hook-form";
import type { CostSheetFormValues } from "../../input-schemas";

const NUMBER_INPUT = `${FORM_INPUT_CLASS} text-right tabular-nums`;

/**
 * Breaks of a cost sheet by carton count — the layout of `PriceTierEditor` (whose form and limits are the price tiers'):
 * 1–10 rows typed in any order (the BE sorts), each cell with its error below; the BE names `breaks.*` without a row,
 * so its message sits above the rows.
 */
export function CostBreakEditor({
  form,
  idPrefix,
}: {
  form: UseFormReturn<CostSheetFormValues>;
  idPrefix: string;
}) {
  const { fields, append, remove } = useFieldArray({ control: form.control, name: "breaks" });
  const errors = form.formState.errors.breaks;
  // Two rows of the same count is a cross-row rule: changing one count re-checks every row
  const revalidate = () => void form.trigger("breaks");
  const full = fields.length >= COST_SHEET_LIMITS.breaksMax;

  return (
    <fieldset className="m-0 min-w-0 space-y-2 border-0 p-0">
      <legend className="text-ink-secondary mb-1 text-xs font-medium">{F.breaks}</legend>
      {typeof errors?.message === "string" && (
        <p className="text-danger text-xs">{errors.message}</p>
      )}
      {typeof errors?.root?.message === "string" && (
        <p className="text-danger text-xs">{errors.root.message}</p>
      )}
      <ol className="space-y-2">
        {fields.map((field, i) => {
          const rowErrors = errors?.[i];
          const label = F.breakLabel(i + 1);
          return (
            <li
              key={field.id}
              aria-label={label}
              className="grid grid-cols-[1fr_1fr_auto] items-start gap-2"
            >
              <div className="space-y-1">
                <Label
                  htmlFor={`${idPrefix}-break-${i}-qty`}
                  className="text-ink-secondary text-xs"
                >
                  {`${label} — ${F.minCartons}`}
                </Label>
                <Input
                  id={`${idPrefix}-break-${i}-qty`}
                  inputMode="numeric"
                  {...form.register(`breaks.${i}.minCartons`, { onChange: revalidate })}
                  className={NUMBER_INPUT}
                />
                {rowErrors?.minCartons && (
                  <p className="text-danger text-xs">{rowErrors.minCartons.message}</p>
                )}
              </div>
              <div className="space-y-1">
                <Label
                  htmlFor={`${idPrefix}-break-${i}-cost`}
                  className="text-ink-secondary text-xs"
                >
                  {`${label} — ${F.unitCost}`}
                </Label>
                <Input
                  id={`${idPrefix}-break-${i}-cost`}
                  inputMode="numeric"
                  {...form.register(`breaks.${i}.unitCost`)}
                  className={NUMBER_INPUT}
                />
                {rowErrors?.unitCost && (
                  <p className="text-danger text-xs">{rowErrors.unitCost.message}</p>
                )}
              </div>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="mt-5"
                aria-label={F.removeBreak(i + 1)}
                // At least one break (CostSheet.enter)
                disabled={fields.length <= 1}
                onClick={() => {
                  remove(i);
                  revalidate();
                }}
              >
                <Trash2 className="size-3.5" />
              </Button>
            </li>
          );
        })}
      </ol>
      <div className="flex items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={full}
          onClick={() => append(emptyBreak())}
        >
          <Plus className="size-3.5" /> {F.addBreak}
        </Button>
        {full && <span className={NOTE}>{F.breakLimit}</span>}
      </div>
    </fieldset>
  );
}
