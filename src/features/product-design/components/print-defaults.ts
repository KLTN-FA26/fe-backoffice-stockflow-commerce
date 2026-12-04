/**
 * The values of a print configuration the `.glb` cannot tell: its file rules. Every figure of the model is read from
 * the file (kltn-docs 01 §4.10: material 2026-12-02; a bag's top fold and bottom margin 2026-12-03 — no handle, it is
 * only a shape in the file). Prefilled from the constants (or the stored configuration), validated here. No margin, bleed, seam, glue
 * flap or bottom fold: the producer builds the press's file (owner decision 2026-12-01, kltn-docs 01 §4.10).
 */
import { z } from "zod";

import { PRINT_CONFIG_SCREEN_LABELS } from "@/constants/labels-print-config";
import { PRINT_CONFIG_LIMITS, PRINT_TEMPLATE_DEFAULTS } from "@/constants/numbers";

import type { PrintConfigDto } from "../types";

export type ModelKind = "parametric-cup" | "parametric-bag";

const R = PRINT_CONFIG_SCREEN_LABELS.fileRules.validation;
const wholeIn = ([min, max]: readonly [number, number]) =>
  z
    .number({ error: R.number })
    .int({ error: R.integer })
    .min(min, { error: R.between(min, max) })
    .max(max, { error: R.between(min, max) });

/**
 * The file rules the customer's uploads are held to (BE `CustomizationTemplateRequest` / `PrintConfigRules`):
 * `minDpi` 72–2400, `printColor` (In màu / Chỉ in đen — kltn-docs 01 §4.10, 2026-12-02), at least one known format,
 * `maxFileSizeMb` 1–50, `allowedFontCodes` null (every font) or a non-empty list of codes of 1–64 characters.
 */
export const fileRulesSchema = z.object({
  minDpi: wholeIn(PRINT_CONFIG_LIMITS.minDpiRange),
  printColor: z.enum(PRINT_CONFIG_LIMITS.printColors),
  allowedFileFormats: z.array(z.enum(PRINT_CONFIG_LIMITS.allowedFileFormats)).min(1, {
    error: R.formatsNeeded,
  }),
  maxFileSizeMb: wholeIn(PRINT_CONFIG_LIMITS.maxFileSizeMbRange),
  allowedFontCodes: z
    .array(z.string().min(1).max(PRINT_CONFIG_LIMITS.fontCodeMaxLength))
    .min(1, { error: R.fontsNeeded })
    .nullable(),
});

/** The form's values: the file rules alone (nothing of the model is typed any more). */
export const printDefaultsSchema = fileRulesSchema;

export type PrintDefaultsValues = z.infer<typeof printDefaultsSchema>;

/** The stored formats the form knows (an unknown one cannot be ticked, so it would only block the save). */
const narrowFormats = (formats: readonly string[]): PrintDefaultsValues["allowedFileFormats"] =>
  PRINT_CONFIG_LIMITS.allowedFileFormats.filter((format) => formats.includes(format));

/** The values of the form for a kind: from the stored configuration if it is of that kind, else the constants. */
export function defaultsFor(kind: ModelKind, stored: PrintConfigDto | null): PrintDefaultsValues {
  return {
    // The file rules belong to the configuration, not to a kind: a stored one keeps them whatever file is chosen.
    minDpi: stored?.minDpi ?? PRINT_TEMPLATE_DEFAULTS.minDpi,
    printColor: stored?.printColor ?? PRINT_TEMPLATE_DEFAULTS.printColor,
    allowedFileFormats: stored
      ? narrowFormats(stored.allowedFileFormats)
      : [...PRINT_TEMPLATE_DEFAULTS.allowedFileFormats],
    maxFileSizeMb: stored?.maxFileSizeMb ?? PRINT_TEMPLATE_DEFAULTS.maxFileSizeMb,
    allowedFontCodes: stored?.allowedFontCodes ?? null,
  };
}
