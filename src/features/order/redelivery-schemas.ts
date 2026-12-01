/**
 * Giao lại hàng hoàn (D58; docs 17 §4.15 bước 63–65): input của quyết định giao lại / rút quyết định và DTO gợi ý phí
 * (BE `DeliveryFailureCaseRequests.Redelivery`, `Withdrawal`; `RedeliveryFeeSuggestionResponse`).
 */

import { z } from "zod";

import {
  CUSTOMER_ATTRIBUTABLE_CAUSES,
  FEE_NOT_PRICED_REASONS,
  FEE_SUGGESTION_MISSING_REASONS,
  ORDER_DELIVERY_FAILURE_REASONS,
  REDELIVERY_LABELS,
  REDELIVERY_LIMITS,
  REDELIVERY_MODES,
} from "@/constants";
import { ORDER_STATUS_UNKNOWN } from "@/constants/statuses";

const D = REDELIVERY_LABELS.decide;
const F = REDELIVERY_LABELS.fee;

export type RedeliveryMode = (typeof REDELIVERY_MODES)[number];
type Cause = (typeof ORDER_DELIVERY_FAILURE_REASONS)[number];

/** D58: phí giao lại > 0 chỉ khi nguyên nhân là của khách (BE 400 `redeliveryFee` code `CustomerCause`). */
export function isCustomerCause(cause: string): boolean {
  return (CUSTOMER_ATTRIBUTABLE_CAUSES as readonly string[]).includes(cause);
}

/**
 * Lý do ô phí bị khoá ở 0, hoặc null khi được nhập. D58: phí > 0 chỉ khi nguyên nhân của khách VÀ hợp đồng có điều khoản
 * giao thất bại (BE `DELIVERY_FAILURE_FEE_NOT_IN_CONTRACT`). UI-only — Backend phải re-check.
 */
export function redeliveryFeeLock(cause: string, contractHasClause: boolean): string | null {
  if (cause !== "" && !isCustomerCause(cause)) return F.lockedNotCustomer;
  if (!contractHasClause) return F.lockedNoClause;
  return null;
}

const noteSchema = z
  .string()
  .trim()
  .min(1, D.noteRequired)
  .max(REDELIVERY_LIMITS.noteMax, D.noteRequired);

/** Ô form — "" = chưa chọn / chưa nhập. Phí KHÔNG điền sẵn, kể cả 0 (D58: bắt buộc nhập, không mặc định). */
export interface RedeliveryFormValues {
  mode: string;
  cause: string;
  fee: string;
  feeSuggestionId: string;
  note: string;
}

export const REDELIVERY_FORM_DEFAULTS = (
  mode: RedeliveryMode,
  cause: string,
): RedeliveryFormValues => ({ mode, cause, fee: "", feeSuggestionId: "", note: "" });

export interface RedeliveryValues {
  mode: RedeliveryMode;
  travelsWithBatchId?: string;
  cause: Cause;
  redeliveryFee: number;
  feeSuggestionId?: string;
  note: string;
}

/**
 * Schema hộp thoại giao lại theo ca: `travelsWithBatchId` = `nextBatch.id` CHỈ với `WITH_NEXT_BATCH`; giao riêng thì không
 * gửi (BE 400 field `travelsWithBatchId`). Phí nguyên ≥ 0, ≤ 15 chữ số; bị khoá thì phải là 0.
 */
export function redeliverySchema(context: {
  nextBatchId: string | null;
  contractHasClause: boolean;
}) {
  return z
    .object({
      // Ô form là chuỗi ("" = chưa chọn) → pipe sang enum để kiểu input của form vẫn là string
      mode: z.string().pipe(z.enum(REDELIVERY_MODES, { error: D.modeRequired })),
      cause: z.string().pipe(z.enum(ORDER_DELIVERY_FAILURE_REASONS, { error: D.causeRequired })),
      fee: z
        .string()
        .trim()
        .regex(/^\d+$/, F.required)
        .max(REDELIVERY_LIMITS.feeMaxDigits, F.tooLong)
        .transform(Number),
      feeSuggestionId: z.string(),
      note: noteSchema,
    })
    .superRefine((value, ctx) => {
      const lock = redeliveryFeeLock(value.cause, context.contractHasClause);
      if (lock && value.fee > 0) ctx.addIssue({ code: "custom", path: ["fee"], message: lock });
      if (value.mode === "WITH_NEXT_BATCH" && !context.nextBatchId) {
        ctx.addIssue({ code: "custom", path: ["mode"], message: D.batchMissing });
      }
    })
    .transform((value): RedeliveryValues => ({
      mode: value.mode,
      ...(value.mode === "WITH_NEXT_BATCH" && context.nextBatchId
        ? { travelsWithBatchId: context.nextBatchId }
        : {}),
      cause: value.cause,
      redeliveryFee: value.fee,
      ...(value.feeSuggestionId ? { feeSuggestionId: value.feeSuggestionId } : {}),
      note: value.note,
    }));
}

/** Rút quyết định giao lại: `{note}` 1..1000. */
export const withdrawRedeliverySchema = z.object({
  note: z
    .string()
    .trim()
    .min(1, REDELIVERY_LABELS.withdraw.noteRequired)
    .max(REDELIVERY_LIMITS.noteMax, REDELIVERY_LABELS.withdraw.noteRequired),
});

export type WithdrawRedeliveryValues = z.output<typeof withdrawRedeliverySchema>;

/* ── Gợi ý phí giao lại (§3.4) ─────────────────────────────────────── */

const vehicleOption = z.object({
  vehicleTypeId: z.string().nullish(),
  code: z.string().nullish(),
  name: z.string().nullish(),
  vehicles: z.number(),
  lastVehicleFillPercent: z.number().nullish(),
  unplacedCartons: z.number().nullish(),
  rentalPrice: z.number().nullish(),
  currency: z.string().nullish(),
  budgetExhausted: z.boolean().nullish(),
  timedOut: z.boolean().nullish(),
});

const loadEstimate = z
  .object({
    cartons: z.number(),
    volumeM3: z.number(),
    weightKg: z.number(),
    options: z.array(vehicleOption).nullish(),
  })
  .transform((load) => ({ ...load, options: load.options ?? [] }))
  .nullish()
  .transform((load) => load ?? null);

/** Đọc dễ dãi: nguồn / lý do mới của BE không làm hỏng hộp thoại. */
const tolerant = <T extends readonly [string, ...string[]]>(values: T) =>
  z
    .enum([...values, ORDER_STATUS_UNKNOWN])
    .nullish()
    .catch(ORDER_STATUS_UNKNOWN);

export const redeliveryFeeSuggestionSchema = z
  .object({
    suggestionId: z.string(),
    caseId: z.string(),
    mode: z.enum(REDELIVERY_MODES).catch("OWN_TRIP"),
    travelsWithBatchId: z.string().nullish(),
    travelsWithBatchSeq: z.number().nullish(),
    amount: z.number().nullish(),
    currency: z.string().nullish(),
    source: z.string().nullish(),
    notPricedBecause: tolerant(FEE_NOT_PRICED_REASONS),
    withReturnedGoods: loadEstimate,
    nextBatchAlone: loadEstimate,
    missing: z
      .array(z.object({ sku: z.string(), reason: tolerant(FEE_SUGGESTION_MISSING_REASONS) }))
      .nullish(),
    computedAt: z.string(),
    computedByName: z.string().nullish(),
  })
  .transform((dto) => ({
    ...dto,
    travelsWithBatchId: dto.travelsWithBatchId ?? null,
    travelsWithBatchSeq: dto.travelsWithBatchSeq ?? null,
    amount: dto.amount ?? null,
    currency: dto.currency ?? "VND",
    source: dto.source ?? null,
    notPricedBecause: dto.notPricedBecause ?? null,
    missing: dto.missing ?? [],
    computedByName: dto.computedByName ?? null,
  }));

export const redeliveryFeeSuggestionListSchema = z.array(redeliveryFeeSuggestionSchema);

export type RedeliveryFeeSuggestion = z.output<typeof redeliveryFeeSuggestionSchema>;
