/**
 * DTO của hai trang quản trị trợ lý (contract §5: `GET /feedback`, `GET /usage`; record `MarkedAnswerResponse`,
 * `FeatureUsageResponse`). Parse một lần ở `api-chat.ts`.
 */
import { z } from "zod";

import { ANSWER_VERDICTS, ASSISTANT_LIMITS, TOOL_OUTCOMES } from "@/constants/assistant";
import { ASSISTANT_VALIDATION_MESSAGES } from "@/constants/labels-assistant";

import { tolerantEnum } from "./schemas";

const instant = z.iso.datetime({ offset: true });
const localDate = z.iso.date();

export const markedAnswerDto = z.object({
  feedbackId: z.string(),
  messageId: z.string(),
  verdict: tolerantEnum(ANSWER_VERDICTS),
  comment: z.string().nullish(),
  givenAt: instant,
  raterRoles: z.array(z.string()),
  raterWarehouses: z.array(z.string()),
  question: z.string().nullish(),
  answer: z.string(),
  answeredAt: instant,
  model: z.string().nullish(),
  tools: z.array(
    z.object({
      step: z.number().int(),
      tool: z.string(),
      // Tham số model đưa cho công cụ: JSON bất kỳ, chỉ hiện dạng chữ
      arguments: z.unknown(),
      outcome: tolerantEnum(TOOL_OUTCOMES),
    }),
  ),
  // Ca kiểm thử dạng `golden-set.json`, để sao chép nguyên văn
  goldenCase: z.unknown(),
});

export const markedAnswerPageDto = z.object({
  items: z.array(markedAnswerDto),
  page: z.number().int().nonnegative(),
  size: z.number().int().positive(),
  totalElements: z.number().int().nonnegative(),
  totalPages: z.number().int().nonnegative(),
  hasNext: z.boolean(),
  hasPrevious: z.boolean(),
});

/** Tham số gửi BE: `verdict` (mặc định DOWN), `from` / `to` (ngày VN, cả hai đầu), `page` từ 0, `size` ≤ 50. */
export const markedAnswerParams = z.object({
  verdict: z.enum(ANSWER_VERDICTS).default("DOWN"),
  from: localDate.optional(),
  to: localDate.optional(),
  page: z.number().int().nonnegative().default(0),
  size: z.number().int().min(1).max(ASSISTANT_LIMITS.markedAnswersPageSize),
});

export const usageDto = z.object({
  from: localDate,
  to: localDate,
  featureKeys: z.array(z.string()),
  rows: z.array(
    z.object({
      day: localDate,
      featureKey: z.string(),
      role: z.string(),
      uses: z.number().int().nonnegative(),
    }),
  ),
});

const MS_PER_DAY = 86_400_000;

/** Khoảng ngày của thống kê: `from` ≤ `to`, tối đa 92 ngày tính cả hai đầu (contract §5.2, BE trả 400 nếu vượt). */
export const usageParams = z
  .object({ from: localDate, to: localDate })
  .refine((range) => range.from <= range.to, {
    path: ["to"],
    message: ASSISTANT_VALIDATION_MESSAGES.usageFromAfterTo,
  })
  .refine(
    (range) =>
      (Date.parse(range.to) - Date.parse(range.from)) / MS_PER_DAY + 1 <=
      ASSISTANT_LIMITS.usageMaxDays,
    { path: ["to"], message: ASSISTANT_VALIDATION_MESSAGES.usageRangeTooLong },
  );
