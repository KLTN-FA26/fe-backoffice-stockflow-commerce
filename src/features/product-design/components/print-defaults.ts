/**
 * The defaults of a print configuration that the `.glb` cannot tell: rim, material, top fold, handle. Prefilled from
 * the constants (or the stored configuration), edited under "Nâng cao", validated here. No margin, bleed, seam, glue
 * flap or bottom fold: the producer builds the press's file (owner decision 2026-12-01, kltn-docs 01 §4.10).
 */
import { z } from "zod";

import { PRINT_CONFIG_SCREEN_LABELS } from "@/constants/labels-print-config";
import { PRINT_CONFIG_LIMITS, PRINT_TEMPLATE_DEFAULTS } from "@/constants/numbers";

import { DEFAULT_MODEL_DEFAULTS } from "../model3d/measure-types";
import { bagModelSchema, cupModelSchema } from "../model3d/model-types";
import { geometryFaults } from "../print-config-rules";

import type { BagModel, CupModel } from "../model3d/model-types";
import type { PrintConfigDto } from "../types";

export type ModelKind = "parametric-cup" | "parametric-bag";

const V = PRINT_CONFIG_SCREEN_LABELS.advanced.validation;
const figure = z.number({ error: V.number }).min(0, { error: V.notNegative });
const upTo = (max: number) => figure.max(max, { error: V.atMost(max) });
const { modelFigureMaxMm } = PRINT_CONFIG_LIMITS;

const R = PRINT_CONFIG_SCREEN_LABELS.fileRules.validation;
const wholeIn = ([min, max]: readonly [number, number]) =>
  z
    .number({ error: R.number })
    .int({ error: R.integer })
    .min(min, { error: R.between(min, max) })
    .max(max, { error: R.between(min, max) });

/**
 * The file rules the customer's uploads are held to (BE `CustomizationTemplateRequest` / `PrintConfigRules`):
 * `minDpi` 72–2400, `colorMode`, at least one known format, `maxFileSizeMb` 1–50, `maxColors` null (no limit) or
 * 1–12, `allowedFontCodes` null (every font) or a non-empty list of codes of 1–64 characters.
 */
export const fileRulesSchema = z.object({
  minDpi: wholeIn(PRINT_CONFIG_LIMITS.minDpiRange),
  colorMode: z.enum(PRINT_CONFIG_LIMITS.colorModes),
  allowedFileFormats: z.array(z.enum(PRINT_CONFIG_LIMITS.allowedFileFormats)).min(1, {
    error: R.formatsNeeded,
  }),
  maxFileSizeMb: wholeIn(PRINT_CONFIG_LIMITS.maxFileSizeMbRange),
  maxColors: wholeIn(PRINT_CONFIG_LIMITS.maxColorsRange).nullable(),
  allowedFontCodes: z
    .array(z.string().min(1).max(PRINT_CONFIG_LIMITS.fontCodeMaxLength))
    .min(1, { error: R.fontsNeeded })
    .nullable(),
});

/**
 * The limits of each value on its own (BE `PrintConfigRules`): a cup's rim and a bag's top fold
 * (`requireNonNegative`, at most 2000). The fold is added on top of the face height (see `withDefaults`): the height
 * that makes is checked with the model, by `printDefaultsSchemaFor`.
 */
export const printDefaultsSchema = fileRulesSchema.extend({
  rimMm: upTo(modelFigureMaxMm),
  cupMaterial: cupModelSchema.shape.material,
  bagMaterial: bagModelSchema.shape.material,
  handle: bagModelSchema.shape.handle,
  topFoldMm: upTo(modelFigureMaxMm),
});

export type PrintDefaultsValues = z.infer<typeof printDefaultsSchema>;

/**
 * The form's schema for the model in play (the chosen file's, else the stored one): the BE rules that need its sizes,
 * each on the field the BE names (`geometryFaults`: a bag's height with its fold). `null` (no model yet) checks the
 * values alone. Built again on every render: react-hook-form validates with the latest resolver.
 */
export function printDefaultsSchemaFor(model: CupModel | BagModel | null) {
  if (!model) return printDefaultsSchema;
  return printDefaultsSchema.superRefine((values, ctx) => {
    for (const { field, message } of geometryFaults(model, values)) {
      ctx.addIssue({ code: "custom", path: [field], message });
    }
  });
}

/** The stored formats the form knows (an unknown one cannot be ticked, so it would only block the save). */
const narrowFormats = (formats: readonly string[]): PrintDefaultsValues["allowedFileFormats"] =>
  PRINT_CONFIG_LIMITS.allowedFileFormats.filter((format) => formats.includes(format));

/** The values of the form for a kind: from the stored configuration if it is of that kind, else the constants. */
export function defaultsFor(kind: ModelKind, stored: PrintConfigDto | null): PrintDefaultsValues {
  const same = stored?.model?.kind === kind ? stored : null;
  const fallback = PRINT_TEMPLATE_DEFAULTS[kind === "parametric-cup" ? "cup" : "bag"];
  const model = same?.model;
  const cup = model?.kind === "parametric-cup" ? model : null;
  const bag = model?.kind === "parametric-bag" ? model : null;
  return {
    // The file rules belong to the configuration, not to a kind: a stored one keeps them whatever file is chosen.
    minDpi: stored?.minDpi ?? PRINT_TEMPLATE_DEFAULTS.minDpi,
    colorMode: stored?.colorMode ?? PRINT_TEMPLATE_DEFAULTS.colorMode,
    allowedFileFormats: stored
      ? narrowFormats(stored.allowedFileFormats)
      : [...PRINT_TEMPLATE_DEFAULTS.allowedFileFormats],
    maxFileSizeMb: stored?.maxFileSizeMb ?? PRINT_TEMPLATE_DEFAULTS.maxFileSizeMb,
    maxColors: stored ? stored.maxColors : fallback.maxColors,
    allowedFontCodes: stored?.allowedFontCodes ?? null,
    rimMm: cup?.rimMm ?? DEFAULT_MODEL_DEFAULTS.rimMm,
    cupMaterial: cup?.material ?? DEFAULT_MODEL_DEFAULTS.cupMaterial,
    bagMaterial: bag?.material ?? DEFAULT_MODEL_DEFAULTS.bagMaterial,
    handle: bag?.handle ?? DEFAULT_MODEL_DEFAULTS.handle,
    topFoldMm: bag?.topFoldMm ?? 0,
  };
}
