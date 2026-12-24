"use client";

import { ADMIN_ROUTES } from "@/constants";
import Link from "next/link";

import {
  COST_SHEET_DETAIL_LABELS as D,
  MARGIN_OVERRIDE_LABELS as M,
} from "@/constants/labels-cost-sheet";
import { FIELD_LABEL_CLASS } from "@/components/shared/FormField";
import { FORM_INPUT_CLASS } from "@/components/shared/form-control-classes";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { activeSheetIdOf } from "../../errors";

import type { UseFormReturn } from "react-hook-form";
import type { OverrideFormValues } from "../../input-schemas";

const PCT = `${FORM_INPUT_CLASS} text-right tabular-nums`;

/** The band's pair: one for the sheet, whose single cost it marks up (no per-break pairs since 18/12/2026). */
export function OverrideFields({ form }: { form: UseFormReturn<OverrideFormValues> }) {
  const { errors } = form.formState;
  const recheck = () => void form.trigger();
  return (
    <div className="grid grid-cols-2 gap-3">
      {(["min", "target"] as const).map((key) => (
        <div key={key} className="space-y-1">
          <Label htmlFor={`ovr-${key}`} className={FIELD_LABEL_CLASS}>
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
