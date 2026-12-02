/**
 * Hàm thuần của trợ lý: nhãn và tông cho enum (kể cả giá trị lạ), link an toàn, sắp xếp, lọc phía FE, câu báo lỗi.
 * Không React, không gọi mạng — test được riêng.
 */
import {
  ASSISTANT_ERROR_CODES,
  ASSISTANT_PRIORITIES,
  ASSISTANT_PRIORITY_TONE,
  ASSISTANT_SEVERITY_TONE,
  MATCH_REASONS_WARNING,
} from "@/constants/assistant";
import { ASSISTANT_ERROR_MESSAGES, ASSISTANT_UNKNOWN_LABEL } from "@/constants/labels-assistant";

import { ApiError } from "@/lib/api/error";

import type { CollectionItem, FollowUpItem, NextSteps, WorkQueueSection } from "./types";

export type AssistantTone = "positive" | "warning" | "danger" | "info" | "neutral" | "muted";

/** Nhãn của một giá trị enum đã parse bằng `tolerantEnum` (`null` = giá trị lạ). */
export function labelOf<K extends string>(labels: Record<K, string>, value: K | null): string {
  return value === null ? ASSISTANT_UNKNOWN_LABEL : labels[value];
}

export function severityTone(severity: WorkQueueSection["severity"]): AssistantTone {
  return severity === null ? "neutral" : ASSISTANT_SEVERITY_TONE[severity];
}

export function priorityTone(priority: CollectionItem["priority"]): AssistantTone {
  return priority === null ? "neutral" : ASSISTANT_PRIORITY_TONE[priority];
}

/** Lý do khớp có chấm cảnh báo (`AMOUNT_ABOVE_DUE`); còn lại trung tính. */
export function matchReasonTone(reason: string | null): AssistantTone {
  return reason !== null && (MATCH_REASONS_WARNING as readonly string[]).includes(reason)
    ? "warning"
    : "neutral";
}

const ADMIN_PREFIX = "/admin/";

/**
 * Chỉ cho đi theo `href` của BE khi là đường dẫn back office (`/admin/...`): không `//host`, không `\`, không ký tự điều
 * khiển. Còn lại → `null` (hiện chữ, không link). Phòng thủ: link không dẫn ra trang ngoài.
 */
export function safeAdminHref(href: string | null | undefined): string | null {
  if (!href || !href.startsWith(ADMIN_PREFIX)) return null;
  if (href.includes("\\") || href.includes("//")) return null;
  for (const char of href) {
    const code = char.charCodeAt(0);
    if (code < 0x20 || code === 0x7f) return null;
  }
  return href;
}

/** Số hiện ở tiêu đề section: `count=null` (section lỗi hoặc BE không đếm) → không hiện số. */
export function sectionCount(section: Pick<WorkQueueSection, "count" | "failed">): number | null {
  return section.failed ? null : (section.count ?? null);
}

const PRIORITY_RANK: Record<(typeof ASSISTANT_PRIORITIES)[number], number> = {
  HIGH: 0,
  MEDIUM: 1,
  LOW: 2,
};
const rankOf = (priority: CollectionItem["priority"]) =>
  priority === null ? ASSISTANT_PRIORITIES.length : PRIORITY_RANK[priority];

/** Cần thu: ưu tiên → số ngày quá hạn (nhiều trước) → số tiền (lớn trước), như BE xếp (contract §2.2). */
export function sortCollections(items: readonly CollectionItem[]): CollectionItem[] {
  return [...items].sort(
    (a, b) =>
      rankOf(a.priority) - rankOf(b.priority) ||
      b.daysOverdue - a.daysOverdue ||
      b.amountDue - a.amountDue,
  );
}

/** Cần đôn đốc: ưu tiên → số ngày trễ (nhiều trước). */
export function sortFollowUps(items: readonly FollowUpItem[]): FollowUpItem[] {
  return [...items].sort(
    (a, b) => rankOf(a.priority) - rankOf(b.priority) || (b.daysLate ?? 0) - (a.daysLate ?? 0),
  );
}

/** Đơn chưa kiểm hết: không được nói "không có gì chặn" (contract §1.1). */
export function nextStepsState(steps: NextSteps): "moving" | "blocked" | "notLive" | "unchecked" {
  if (steps.movingNormally) return "moving";
  if (steps.blockers.length > 0) return "blocked";
  if (steps.notChecked.length > 0) return "unchecked";
  return "notLive";
}

/** Mã lỗi BE của một lỗi bất kỳ (`ApiError.code`), hoặc `null`. */
export function errorCodeOf(error: unknown): string | null {
  return error instanceof ApiError ? error.code : null;
}

export function isForbidden(error: unknown): boolean {
  return error instanceof ApiError && error.status === 403;
}

/** Trợ lý bị tắt ở BE (nháp: `ASSISTANT_UNAVAILABLE`; chat: `ASSISTANT_DISABLED`). */
export function isAssistantOff(error: unknown): boolean {
  const code = errorCodeOf(error);
  return code === ASSISTANT_ERROR_CODES.unavailable || code === ASSISTANT_ERROR_CODES.disabled;
}

const KNOWN_MESSAGES: Readonly<Record<string, string>> = ASSISTANT_ERROR_MESSAGES;

/** Câu báo cho người dùng: câu riêng theo mã nếu có, 403 → "không có quyền", zod → "sai định dạng", còn lại chữ của BE. */
export function assistantErrorMessage(error: unknown): string {
  const code = errorCodeOf(error);
  const known = code ? KNOWN_MESSAGES[code] : undefined;
  if (known) return known;
  if (isForbidden(error)) return ASSISTANT_ERROR_MESSAGES.FORBIDDEN;
  if (error instanceof Error && error.name === "ZodError")
    return ASSISTANT_ERROR_MESSAGES.INVALID_RESPONSE;
  if (error instanceof ApiError && error.message) return error.message;
  return ASSISTANT_ERROR_MESSAGES.GENERIC;
}
