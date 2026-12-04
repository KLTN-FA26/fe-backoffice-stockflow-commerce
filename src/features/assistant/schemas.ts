/**
 * DTO của các việc trợ lý gắn vào màn có sẵn (contract BE `docs/assistant-work-features-fe-contract.md` §1–§4, record
 * `controller/dto/*Response.java`). Parse MỘT lần ở `api.ts`.
 *
 * - BE bỏ trường null khỏi JSON (`non_null`) trừ chỗ `@JsonInclude(ALWAYS)` → trường có thể null dùng `.nullish()`.
 * - Enum dùng để vẽ đi qua `tolerantEnum`: BE thêm giá trị mới thì dòng đó hiện "Khác", màn không vỡ.
 * - `blockers[].code` là `z.string()`: enum trong `NextStepsResponse` thiếu `AWAITING_RELEASE`, `AWAITING_PICK` mà code
 *   BE vẫn trả (`OrderBlockers.java`); FE vẽ thẳng `title` / `detail`, không rẽ nhánh theo mã.
 * - Không `.strict()`: trường mới của BE không được làm vỡ màn đang chạy.
 */
import { z } from "zod";

import {
  ASSISTANT_LIMITS,
  ASSISTANT_SEVERITIES,
  DRAFT_SOURCE_KINDS,
  NOT_CHECKED_VALUES,
  WAITING_ON_VALUES,
  WORK_QUEUE_SECTION_KEYS,
} from "@/constants/assistant";

/** Giá trị enum; lạ → `null` (vẽ "Khác", tông trung tính). */
export const tolerantEnum = <const T extends readonly [string, ...string[]]>(values: T) =>
  z.enum(values).nullable().catch(null);

const instant = z.iso.datetime({ offset: true });
const money = z.number();

export const draftSourceDto = z.object({
  kind: tolerantEnum(DRAFT_SOURCE_KINDS),
  label: z.string(),
  href: z.string().nullish(),
});

export const draftDto = z.object({
  text: z.string(),
  sources: z.array(draftSourceDto),
  unverifiedCodes: z.array(z.string()),
  model: z.string().nullish(),
  generatedAt: instant.nullish(),
});
/** Nháp nhắc nợ / tin gửi nhà sản xuất: `{ draft }`. */
export const draftEnvelopeDto = z.object({ draft: draftDto });

/* §3.1 Work queue */
export const workQueueItemDto = z.object({
  label: z.string(),
  detail: z.string().nullish(),
  at: instant.nullish(),
  href: z.string().nullish(),
});
export const workQueueSectionDto = z.object({
  key: z.string(),
  title: z.string(),
  count: z.number().int().nonnegative().nullish(),
  severity: tolerantEnum(ASSISTANT_SEVERITIES),
  href: z.string().nullish(),
  items: z.array(workQueueItemDto),
  failed: z.boolean(),
});
export const workQueueDto = z.object({
  generatedAt: instant,
  warehouse: z.string().nullish(),
  sections: z.array(workQueueSectionDto),
});
/** Khoá section đã biết — chỉ để tra cứu, không chặn khoá mới. */
export const workQueueSectionKey = z.enum(WORK_QUEUE_SECTION_KEYS);

/* §1.1 Next steps */
export const blockerDto = z.object({
  code: z.string(),
  waitingOn: tolerantEnum(WAITING_ON_VALUES),
  title: z.string(),
  detail: z.string().nullish(),
  nextStep: z.string().nullish(),
  batchSeq: z.number().int().nullish(),
  amountDue: money.nullish(),
  href: z.string().nullish(),
});
export const nextStepsDto = z.object({
  orderNumber: z.string(),
  status: z.string(),
  statusLabel: z.string(),
  blockers: z.array(blockerDto),
  notChecked: z.array(tolerantEnum(NOT_CHECKED_VALUES)),
  movingNormally: z.boolean(),
  blockersTruncated: z.boolean(),
});

/* §1.2, §1.3 Chat drafts */
export const replyDraftInput = z.object({
  instruction: z.string().trim().max(ASSISTANT_LIMITS.instructionMax).optional(),
});
export const replyDraftDto = z.object({
  draft: draftDto,
  orderNumbers: z.array(z.string()),
  language: z.string().nullish(),
});
export const chatSummaryDto = z.object({
  summary: draftDto,
  customerAsks: z.array(z.string()),
  promisesMade: z.array(z.string()),
  openQuestions: z.array(z.string()),
  orderNumbers: z.array(z.string()),
});

/* §4.1 Error explanations */
export const errorExplanationDto = z.object({
  errorCode: z.string(),
  message: z.string(),
  rules: z.array(
    z.object({
      ruleId: z.string(),
      chapter: z.string(),
      title: z.string(),
      text: z.string(),
      href: z.string().nullish(),
    }),
  ),
  nextSteps: z.array(z.string()),
});
