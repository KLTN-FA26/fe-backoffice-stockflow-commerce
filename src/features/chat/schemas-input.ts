/**
 * Chat workspace forms (react-hook-form + zod). Each refine cites the decision of CHAT-HOP-DONG / kltn-docs 16 it
 * encodes; the backend re-checks every rule (§3.3 errors).
 */

import { z } from "zod";

import { CHAT_SNOOZE_LABELS } from "@/constants/labels-chat-actions";
import { CHAT_WORKSPACE_LIMITS as LIMITS } from "@/constants/numbers";
import { vietnamLocalToInstant } from "@/lib/format/date-input";
import { uuid } from "@/lib/validation/primitives";

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

/** D6.1: an escalation names an active supervisor and says why (16 §4.6 step 17, reason ≤ 1000). */
export const escalateInputSchema = z.object({
  targetUserId: uuid("Chọn người giám sát sẽ nhận hội thoại."),
  reason: z
    .string()
    .trim()
    .min(1, "Ghi lý do chuyển quản lý.")
    .max(LIMITS.escalationReasonMax, `Lý do tối đa ${LIMITS.escalationReasonMax} ký tự.`),
});
export type EscalateInput = z.infer<typeof escalateInputSchema>;

/**
 * D4: an internal question goes to ONE named person (not a team, O3) and says what is asked (≤ 2000). Asking oneself
 * is refused by the BE (`ck_internal_request_not_self`); the consultee list never offers the caller.
 */
export const askInternalInputSchema = z.object({
  assigneeId: uuid("Chọn người được hỏi."),
  question: z
    .string()
    .trim()
    .min(1, "Nhập câu hỏi.")
    .max(LIMITS.questionMax, `Câu hỏi tối đa ${LIMITS.questionMax} ký tự.`),
  contextId: z.string(),
  wait: z.boolean(),
});
export type AskInternalInput = z.infer<typeof askInternalInputSchema>;

/** §3.3 answer: 1–4000 characters. */
export const answerInputSchema = z.object({
  text: z
    .string()
    .trim()
    .min(1, "Nhập câu trả lời.")
    .max(LIMITS.answerMax, `Câu trả lời tối đa ${LIMITS.answerMax} ký tự.`),
});
export type AnswerInput = z.infer<typeof answerInputSchema>;

/** D7: merge into another open conversation of the same customer (the BE checks the rest, `CHAT_MERGE_NOT_ALLOWED`). */
export const mergeInputSchema = z.object({
  targetId: uuid("Chọn hội thoại đích."),
  note: z.string().trim().max(LIMITS.mergeNoteMax, `Ghi chú tối đa ${LIMITS.mergeNoteMax} ký tự.`),
});
export type MergeInput = z.infer<typeof mergeInputSchema>;

/**
 * D8: a snooze lies between now + 5 minutes and now + 30 days (`stockflow.chat.snooze-min` / `snooze-max`, BE 400
 * `refusal.chat.snoozeWindow`). `until` is a Vietnam local `yyyy-MM-ddTHH:mm`; `now` is injected for tests.
 */
export function snoozeInputSchema(now: () => number = Date.now) {
  return z.object({
    until: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, "Chọn ngày giờ hẹn.")
      .refine((local) => {
        const at = Date.parse(vietnamLocalToInstant(local));
        const t = now();
        return (
          Number.isFinite(at) &&
          at >= t + LIMITS.snoozeMinMinutes * MINUTE &&
          at <= t + LIMITS.snoozeMaxDays * DAY
        );
      }, CHAT_SNOOZE_LABELS.window),
  });
}
export type SnoozeInput = z.infer<ReturnType<typeof snoozeInputSchema>>;
