"use client";

import { FileCheck2 } from "lucide-react";
import { useWatch } from "react-hook-form";

import { PRINT_CONFIG_SCREEN_LABELS } from "@/constants/labels-print-config";
import { PRINT_CONFIG_LIMITS } from "@/constants/numbers";
import { cn } from "cn";
import { DetailSection } from "@/components/shared/DetailSection";
import { FORM_INPUT_CLASS } from "@/components/shared/form-control-classes";
import { TextField } from "@/components/shared/TextField";

import { Choices } from "./FileRulesChoices";
import { Fonts } from "./FontsField";
import { savedHint } from "./saved-values";

import type { Control, FieldErrors, UseFormRegister } from "react-hook-form";
import type { PrintDefaultsValues } from "./print-defaults";

const TEXT = PRINT_CONFIG_SCREEN_LABELS.fileRules;
const FIELDS = [
  "minDpi",
  "allowedFileFormats",
  "maxFileSizeMb",
  "allowedFontCodes",
] as const;

/**
 * "Ràng buộc file": what the customer's uploads are held to. Editable beside the defaults, in the same form (so
 * "dirty", the save and the server's field errors follow); closed until opened and kept open while one of its fields
 * has an error. The BE reads a missing list of fonts as "every font". The colour limit is no longer here: it belongs to
 * the print method chosen by the customer (FE-02 §5, `printColor` removed). With `saved` (the stored configuration's
 * rules), a changed field says what is stored under it.
 */
export function FileRulesForm({
  register,
  control,
  errors,
  disabled,
  saved = null,
}: {
  register: UseFormRegister<PrintDefaultsValues>;
  control: Control<PrintDefaultsValues>;
  errors: FieldErrors<PrintDefaultsValues>;
  disabled: boolean;
  saved?: PrintDefaultsValues | null;
}) {
  const current = useWatch({ control });
  const hint = (name: (typeof FIELDS)[number]) => savedHint(name, current, saved);
  const below = (name: (typeof FIELDS)[number]) => {
    const text = hint(name);
    return text && <p className="text-ink-tertiary text-xs">{text}</p>;
  };
  const hasError = FIELDS.some((name) => errors[name] !== undefined);
  const message = (name: (typeof FIELDS)[number]) => {
    const error = errors[name];
    // A list's error sits on the list, or on one of its entries.
    return error?.message ?? (Array.isArray(error) ? error.find(Boolean)?.message : undefined);
  };
  return (
    <DetailSection title={TEXT.title} icon={FileCheck2} defaultOpen={false} forceOpen={hasError}>
      <div className="@container space-y-3">
        <p className="text-ink-secondary max-w-[68ch] text-[0.8125rem]">{TEXT.note}</p>
        <fieldset disabled={disabled} className="grid gap-3 @sm:grid-cols-2 @3xl:grid-cols-3">
          <TextField
            label={TEXT.fields.minDpi}
            type="number"
            inputMode="numeric"
            step={1}
            className={cn(FORM_INPUT_CLASS, "tabular-nums")}
            error={message("minDpi")}
            hint={hint("minDpi")}
            {...register("minDpi", { valueAsNumber: true })}
          />
          <TextField
            label={TEXT.fields.maxFileSizeMb}
            type="number"
            inputMode="numeric"
            step={1}
            className={cn(FORM_INPUT_CLASS, "tabular-nums")}
            error={message("maxFileSizeMb")}
            hint={hint("maxFileSizeMb")}
            {...register("maxFileSizeMb", { valueAsNumber: true })}
          />
          <div className="@sm:col-span-2 @3xl:col-span-3">
            <Choices
              name="allowedFileFormats"
              legend={TEXT.fields.allowedFileFormats}
              control={control}
              choices={PRINT_CONFIG_LIMITS.allowedFileFormats.map((value) => ({
                value,
                label: TEXT.formats[value],
              }))}
              disabled={disabled}
              error={message("allowedFileFormats")}
            />
            {below("allowedFileFormats")}
          </div>
          <Fonts control={control} disabled={disabled} error={message("allowedFontCodes")} />
          {hint("allowedFontCodes") && (
            <p className="text-ink-tertiary text-xs @sm:col-span-2 @3xl:col-span-3">
              {hint("allowedFontCodes")}
            </p>
          )}
        </fieldset>
      </div>
    </DetailSection>
  );
}
