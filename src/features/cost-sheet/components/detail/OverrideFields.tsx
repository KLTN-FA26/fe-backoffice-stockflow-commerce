"use client";

import { ADMIN_ROUTES } from "@/constants";
import Link from "next/link";

import {
  COST_SHEET_DETAIL_LABELS as D,
  MARGIN_OVERRIDE_LABELS as M,
} from "@/constants/labels-cost-sheet";
import { formatNumber } from "@/lib/format/number";
import { FORM_INPUT_CLASS } from "@/components/shared/form-control-classes";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { activeSheetIdOf } from "../../errors";

import type { UseFormReturn } from "react-hook-form";
import type { OverrideFormValues } from "../../input-schemas";

const PCT = `${FORM_INPUT_CLASS} text-right tabular-nums`;

/** The band's pair, then one optional pair per break (blank = the break takes the band's pair). */
export function OverrideFields({ form }: { form: UseFormReturn<OverrideFormValues> }) {
  const { errors } = form.formState;
  const recheck = () => void form.trigger();
  return (
    <>
      <div className="grid grid-cols-2 gap-3">
        {(["min", "target"] as const).map((key) => (
          <div key={key} className="space-y-1">
            <Label htmlFor={`ovr-${key}`} className="text-ink-secondary text-xs font-medium">
              {key === "min" ? M.min : M.target}
            </Label>
            <Input
              id={`ovr-${key}`}
              inputMode="decimal"
              {...form.register(key, { onChange: recheck })}
              className={PCT}
            />
            {errors[key] && <p className="text-danger text-xs">{errors[key]?.message}</p>}
          </div>
        ))}
      </div>
      <fieldset className="m-0 min-w-0 space-y-2 border-0 p-0">
        <legend className="text-ink-secondary mb-1 text-xs font-medium">{M.perBreak}</legend>
        {form.getValues("breaks").map((b, i) => (
          <div key={b.minCartons} className="grid grid-cols-[6rem_1fr_1fr] items-start gap-2">
            <span className="text-ink-secondary pt-2 text-xs tabular-nums">
              Từ {formatNumber(b.minCartons)}
            </span>
            {(["min", "target"] as const).map((key) => (
              <div key={key} className="space-y-1">
                <Input
                  aria-label={`${key === "min" ? M.min : M.target} — ${formatNumber(b.minCartons)}`}
                  inputMode="decimal"
                  {...form.register(`breaks.${i}.${key}`, { onChange: recheck })}
                  className={PCT}
                />
                {errors.breaks?.[i]?.[key] && (
                  <p className="text-danger text-xs">{errors.breaks[i]?.[key]?.message}</p>
                )}
              </div>
            ))}
          </div>
        ))}
      </fieldset>
    </>
  );
}

/** COST_SHEET_SUPERSEDED while the dialog was open: the band goes on the sheet in force — open it. */
export function SupersededLink({
  error,
  sheetId,
  onNavigate,
}: {
  error: unknown;
  sheetId: string;
  onNavigate: () => void;
}) {
  const activeId = activeSheetIdOf(error);
  if (!activeId || activeId === sheetId) return null;
  return (
    <Link
      href={ADMIN_ROUTES.costSheets.detail(activeId)}
      className="text-accent-text text-xs font-medium hover:underline"
      onClick={onNavigate}
    >
      {D.openActive}
    </Link>
  );
}
