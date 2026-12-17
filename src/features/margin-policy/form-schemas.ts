import { z } from "zod";

import { MARGIN_POLICY_MESSAGES as M } from "@/constants/labels-margin-policy";
import { MARGIN_POLICY_LIMITS as N, MARGIN_PRICE_STEPS as STEPS } from "@/constants/margin-policy";
import { MARGIN_LAYERS } from "@/constants/quote-costing";

// The form mirrors the BE domain so a refusal is caught before the request; the BE re-checks every bound
// (MarginPair, PricingPolicy) and answers MARGIN_POLICY_INVALID with the field at fault.

/** BR-Q05 / `MarginPair`: a markup percent 0..1000, at most two decimals ("12,5" accepted). */
const percentText = z
  .string()
  .trim()
  .regex(/^\d{1,4}(?:[.,]\d{1,2})?$/, M.percent)
  .transform((s) => Number(s.replace(",", ".")))
  .pipe(z.number().min(0, M.percent).max(N.percentMax, M.percent));

const wholeText = (max: number, message: string) =>
  z
    .string()
    .trim()
    .regex(/^\d{1,4}$/, message)
    .transform(Number)
    .pipe(z.number().int().min(1, message).max(max, message));

const noteText = z
  .string()
  .trim()
  .max(N.note, M.noteLength)
  .transform((s) => (s === "" ? null : s));

/** `MarginPair`: min <= target; reported on min as the BE does. */
const pairShape = { minMarkupPercent: percentText, targetMarkupPercent: percentText };
type PairOut = { minMarkupPercent: number; targetMarkupPercent: number };
const pairInOrder = (v: PairOut) => v.minMarkupPercent <= v.targetMarkupPercent;
const orderIssue = { message: M.order, path: ["minMarkupPercent"] };

/** Layer (a) form: every field required (`DefaultUpdate`), note optional. */
export const defaultForm = z
  .object({
    ...pairShape,
    suggestedPriceStep: z
      .string()
      .transform(Number)
      .refine((n) => (STEPS as readonly number[]).includes(n), M.step),
    costValidityDays: wholeText(N.validityDaysMax, M.validity),
    costExpiryNoticeDays: wholeText(N.noticeDaysMax, M.notice),
    // LocalTime: the BE keeps hours and minutes only.
    costDigestTime: z
      .string()
      .trim()
      .regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/, M.time),
    costRequestDueHours: wholeText(N.dueHoursMax, M.hours),
    priceReviewDueHours: wholeText(N.dueHoursMax, M.hours),
    note: noteText,
  })
  .refine(pairInOrder, orderIssue);

/** Layer (b) form: a print product type's pair (`ProductTypePair`). */
export const typePairForm = z
  .object({ ...pairShape, note: noteText })
  .refine(pairInOrder, orderIssue);

/** `PUT .../margins/default` body (`CostSheetRequests.DefaultUpdate`). */
export const defaultUpdateInput = z.object({
  version: z.number().int().nonnegative(),
  minMarkupPercent: z.number(),
  targetMarkupPercent: z.number(),
  suggestedPriceStep: z.number().int(),
  costValidityDays: z.number().int(),
  costExpiryNoticeDays: z.number().int(),
  costDigestTime: z.string(),
  costRequestDueHours: z.number().int(),
  priceReviewDueHours: z.number().int(),
  note: z.string().nullable(),
});

/** `PUT .../margins/product-types/{typeId}` body: no version for the type's first pair. */
export const typePairInput = z.object({
  version: z.number().int().nonnegative().nullable(),
  minMarkupPercent: z.number(),
  targetMarkupPercent: z.number(),
  note: z.string().nullable(),
});

/** `POST .../margins/impact` body (`CostSheetRequests.Impact`); breaks belong to the SKU layer, not this page. */
export const impactInput = z.object({
  layer: z.enum(MARGIN_LAYERS),
  key: z.string().optional(),
  minMarkupPercent: z.number(),
  targetMarkupPercent: z.number(),
  suggestedPriceStep: z.number().int().optional(),
});

/** The history's filters as the URL holds them: a layer (null = every layer) and Vietnam days `YYYY-MM-DD` ("" = open). */
export const changeFilter = z.object({
  layer: z.enum(MARGIN_LAYERS).nullable(),
  from: z.string(),
  to: z.string(),
});

/** `GET .../margins/changes` filter params: `from` inclusive, `to` exclusive (`changedAt < to`), both instants. */
export const changeFilterParams = z.object({
  layer: z.enum(MARGIN_LAYERS).optional(),
  from: z.string().optional(),
  to: z.string().optional(),
});
