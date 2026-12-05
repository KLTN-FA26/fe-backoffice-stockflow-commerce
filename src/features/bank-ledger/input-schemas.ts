/**
 * Sổ dòng tiền — schema form "Nhập số dư đầu kỳ" (BE `EnterOpeningBalanceRequest`): ngày không sau hôm nay (BE 400
 * VALIDATION_FAILED), số dư là số đồng nguyên, ghi chú ≤ 500 ký tự.
 */

import { z } from "zod";

import { BANK_LEDGER_LIMITS } from "@/constants/bank-ledger";
import { BANK_LEDGER_LABELS } from "@/constants/labels-bank-ledger";

import { todayIso } from "@/lib/date-range";

const L = BANK_LEDGER_LABELS.opening;

export const openingInputSchema = z.object({
  day: z
    .string()
    .min(1, L.dayRequired)
    .refine((day) => day <= todayIso(), L.dayFuture),
  /** Chữ số thuần (`MoneyInput`); BE nhận số đồng nguyên. */
  balance: z.string().min(1, L.balanceRequired),
  note: z
    .string()
    .trim()
    .max(BANK_LEDGER_LIMITS.noteMax, L.noteTooLong(BANK_LEDGER_LIMITS.noteMax)),
});

export type OpeningFormValues = z.input<typeof openingInputSchema>;
export type OpeningFormOutput = z.output<typeof openingInputSchema>;
