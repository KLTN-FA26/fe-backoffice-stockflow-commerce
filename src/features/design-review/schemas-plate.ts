/**
 * The plates of a design, chosen by the Production Coordinator when approving it (BE origin/develop
 * `DesignReviewController.PlateChoiceRequest`, `PlateSets.Options`; KE-HOACH 3.11.3-3.11.4). Every approval names one,
 * else 400 `PLATE_CHOICE_REQUIRED`; a kind not offered now is 409 `PLATE_CHOICE_NOT_ALLOWED` (`details.reason`).
 *
 * No kind carries money (plate price list, 23/12): the BE prices the plates by print method and product type, and an
 * approval goes through without a price. PARTIAL may name `plateCount`, the plates made again (1-14, empty = every plate).
 */

import { z } from "zod";

import { omittedOrNull } from "@/lib/validation/primitives";

import {
  DESIGN_PLATE_CHOICES,
  DESIGN_PLATE_HIDDEN_REASONS,
  DESIGN_PLATE_LABELS as L,
  DESIGN_PLATE_MAKING,
  DESIGN_PLATE_PARTIAL_MAX,
} from "./plate-labels";

import type { PlatePriceFacts } from "@/lib/domain/plate-work";
import type { DesignPlateChoiceKind } from "./plate-labels";

const kindSchema = z.enum(DESIGN_PLATE_CHOICES);

/** `GET /designs/{id}/plate-options` — `PlateSets.Options` (Jackson `non_null`: a null member is omitted). */
export const designPlateOptionsSchema = z.object({
  method: z.object({
    code: z.string(),
    /** `REUSABLE` or `PER_RUN`. */
    plateReuse: z.string(),
  }),
  parent: omittedOrNull(
    z.object({
      sku: z.string(),
      plateSet: omittedOrNull(
        z.object({
          id: z.string(),
          status: z.string(),
          expired: z.boolean(),
          holderName: omittedOrNull(z.string()),
          lastUsedOn: omittedOrNull(z.string()),
          unitsPrinted: z.number(),
          keepUntil: omittedOrNull(z.string()),
          cost: omittedOrNull(z.number()),
        }),
      ),
    }),
  ),
  allowed: z.array(kindSchema),
  /** Each kind not offered, with its reason code (`PlateOptions`). */
  refused: z.partialRecord(kindSchema, z.string()),
  /** The price of one plate for the design's method and product type; null = not in the price list yet. */
  unitPrice: omittedOrNull(z.number()),
});
export type DesignPlateOptions = z.infer<typeof designPlateOptionsSchema>;

/** `PlateChoiceRequest` as sent. */
export interface DesignPlateChoice {
  kind: DesignPlateChoiceKind;
  plateCount?: number;
}

/** What the coordinator typed: digits as strings, as the inputs keep them. */
export interface DesignPlateFields {
  kind: DesignPlateChoiceKind | null;
  plateCount: string;
}

export const EMPTY_PLATE_FIELDS: DesignPlateFields = { kind: null, plateCount: "" };

/** One kind on the screen: offered, or refused for a reason about the parent's set (shown disabled). */
export interface PlateChoiceOption {
  kind: DesignPlateChoiceKind;
  allowed: boolean;
  reason: string | null;
}

/** The kinds to show, in BE order: offered ones, and refused ones whose reason is worth saying; the rest hidden. */
export function plateChoiceOptions(options: DesignPlateOptions): PlateChoiceOption[] {
  return DESIGN_PLATE_CHOICES.flatMap((kind): PlateChoiceOption[] => {
    if (options.allowed.includes(kind)) return [{ kind, allowed: true, reason: null }];
    const reason = options.refused[kind] ?? null;
    if (reason == null || DESIGN_PLATE_HIDDEN_REASONS.includes(reason)) return [];
    return [{ kind, allowed: false, reason }];
  });
}

/** The kind already chosen when there is exactly one to choose. */
export function initialPlateFields(options: DesignPlateOptions | undefined): DesignPlateFields {
  const [only, second] = options?.allowed ?? [];
  return { ...EMPTY_PLATE_FIELDS, kind: only && !second ? only : null };
}

/**
 * What the chosen kind will cost, to read before approving; null when nothing is made. `designPlates` = the plates confirmed
 * for the design, null while the coordinator leaves them to the BE: then only the price of one plate is known.
 */
export function platePriceOf(
  options: DesignPlateOptions,
  fields: DesignPlateFields,
  designPlates: number | null,
): PlatePriceFacts | null {
  const { kind } = fields;
  if (kind == null || !options.allowed.includes(kind) || !DESIGN_PLATE_MAKING.includes(kind))
    return null;
  const again = fields.plateCount.trim();
  const partial =
    kind === "PARTIAL" && again !== "" && !plateChoiceIssues(options, fields).plateCount;
  return { plateCount: partial ? Number(again) : designPlates, unitPrice: options.unitPrice };
}

/** Field problems by the BE's rules (empty = can be sent). Without the options nothing can be chosen yet. */
export function plateChoiceIssues(
  options: DesignPlateOptions | undefined,
  fields: DesignPlateFields,
): Partial<Record<keyof DesignPlateFields, string>> {
  if (!options) return { kind: L.required };
  if (fields.kind == null || !options.allowed.includes(fields.kind)) return { kind: L.required };
  const issues: Partial<Record<keyof DesignPlateFields, string>> = {};
  const count = fields.plateCount.trim();
  if (fields.kind === "PARTIAL" && count) {
    const value = Number(count);
    if (!Number.isInteger(value) || value < 1 || value > DESIGN_PLATE_PARTIAL_MAX)
      issues.plateCount = L.partialRange;
  }
  return issues;
}

/** The `plateChoice` member, only what the kind reads; null while the fields are not valid. */
export function toPlateChoice(
  options: DesignPlateOptions | undefined,
  fields: DesignPlateFields,
): DesignPlateChoice | null {
  if (Object.keys(plateChoiceIssues(options, fields)).length > 0 || fields.kind == null)
    return null;
  const kind = fields.kind;
  const count = fields.plateCount.trim();
  return {
    kind,
    ...(kind === "PARTIAL" && count ? { plateCount: Number(count) } : {}),
  };
}
