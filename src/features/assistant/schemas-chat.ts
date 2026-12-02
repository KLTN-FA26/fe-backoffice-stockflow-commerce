/**
 * DTO của khung chat trợ lý (BE `AssistantController`, `AssistantPanelController`, record `AnswerResponse`,
 * `TranscriptEntryResponse`, `ConversationResponse`, `CapabilitiesResponse`, `TodayResponse`). Parse một lần ở `api-chat.ts`.
 */
import { z } from "zod";

import {
  ANSWER_VERDICTS,
  ASSISTANT_LIMITS,
  TOOL_OUTCOMES,
  TRANSCRIPT_ROLES,
} from "@/constants/assistant";

import { tolerantEnum } from "./schemas";

const instant = z.iso.datetime({ offset: true });

export const toolCallDto = z.object({
  tool: z.string(),
  outcome: tolerantEnum(TOOL_OUTCOMES),
});

/** Một ô của bảng dữ liệu tra được: chữ, số, đúng/sai hoặc rỗng. Là chữ người gõ — luôn hiện dạng chữ, không HTML. */
const cellValue = z.union([z.string(), z.number(), z.boolean(), z.null()]).catch(null);
export const answerTableDto = z.object({
  key: z.string(),
  tool: z.string(),
  columns: z.array(z.string()),
  rows: z.array(z.record(z.string(), cellValue)),
  total: z.number().int().nonnegative(),
  truncated: z.boolean(),
});

export const answerDto = z.object({
  messageId: z.string(),
  answer: z.string(),
  toolCalls: z.array(toolCallDto),
  cutShort: z.boolean(),
  citations: z.array(z.string()).default([]),
  tables: z.array(answerTableDto).default([]),
  suggestions: z.array(z.string()).default([]),
  unverifiedNumbers: z.array(z.string()).default([]),
  unverifiedCodes: z.array(z.string()).default([]),
  instructionLike: z.array(z.string()).default([]),
});

export const transcriptEntryDto = z.object({
  messageId: z.string(),
  sequence: z.number().int(),
  role: tolerantEnum(TRANSCRIPT_ROLES),
  text: z.string(),
  at: instant,
  toolCalls: z.array(toolCallDto).default([]),
  cutShort: z.boolean().default(false),
  citations: z.array(z.string()).default([]),
  tables: z.array(answerTableDto).default([]),
  suggestions: z.array(z.string()).default([]),
  unverifiedNumbers: z.array(z.string()).default([]),
  unverifiedCodes: z.array(z.string()).default([]),
  instructionLike: z.array(z.string()).default([]),
  feedback: tolerantEnum(ANSWER_VERDICTS).optional(),
});
export const transcriptDto = z.array(transcriptEntryDto);

export const conversationDto = z.object({
  id: z.string(),
  title: z.string().nullish(),
  messageCount: z.number().int().nonnegative(),
  lastActivityAt: instant.nullish(),
  createdAt: instant,
  origin: z.string().nullish(),
});
/** BE `PageResponse` (trang đánh số từ 0). */
export const conversationPageDto = z.object({
  items: z.array(conversationDto),
  page: z.number().int().nonnegative(),
  size: z.number().int().positive(),
  totalElements: z.number().int().nonnegative(),
  totalPages: z.number().int().nonnegative(),
  hasNext: z.boolean(),
  hasPrevious: z.boolean(),
});

export const capabilitiesDto = z.object({
  scope: z.string(),
  warehouses: z.array(z.string()),
  dailyLimit: z.number().int().nonnegative(),
  askedToday: z.number().int().nonnegative(),
  tools: z.array(
    z.object({
      name: z.string(),
      granted: z.boolean(),
      requires: z.array(z.string()),
      missing: z.array(z.string()),
      limitation: z.string().nullish(),
    }),
  ),
});

export const todayDto = z.object({
  generatedAt: instant,
  sections: z.array(
    z.object({
      key: z.string(),
      tool: z.string(),
      outcome: tolerantEnum(TOOL_OUTCOMES),
      table: answerTableDto.nullish(),
      note: z.string().nullish(),
    }),
  ),
});

/** Câu hỏi gửi đi (AskRequest: 1–4000 ký tự, không chỉ khoảng trắng). */
export const askInput = z.object({
  text: z.string().trim().min(1).max(ASSISTANT_LIMITS.questionMax),
});

/** Đánh giá câu trả lời (FeedbackRequest: `verdict` UP/DOWN, `reason` ≤ 500). */
export const feedbackInput = z.object({
  verdict: z.enum(ANSWER_VERDICTS),
  reason: z.string().trim().max(ASSISTANT_LIMITS.feedbackCommentMax).optional(),
});

/** Event `tool` của stream: `{tool, outcome}`. */
export const streamToolEventDto = toolCallDto;
/** Event `error` của stream: `{errorCode, message}`. */
export const streamErrorEventDto = z.object({ errorCode: z.string(), message: z.string() });
