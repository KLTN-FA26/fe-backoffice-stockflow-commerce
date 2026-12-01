"use client";

import { TOOL_OUTCOME_LABELS } from "@/constants/labels-assistant";
import { ASSISTANT_CHAT_LABELS } from "@/constants/labels-assistant-chat";

import { Notice } from "@/components/shared/Notice";
import { Skeleton } from "@/components/shared/Skeleton";

import { AssistantChip } from "../../components/AssistantChip";
import { useToday } from "../../queries";
import { assistantErrorMessage, isForbidden, labelOf } from "../../selectors";
import { AnswerTables } from "./AnswerTables";

const L = ASSISTANT_CHAT_LABELS;

/**
 * Thẻ "Hôm nay" (BE `GET /assistant/today`, 1 lần mỗi phút → `useToday` giữ 60 s). Phần tra được → bảng chữ; phần
 * thiếu quyền / lỗi → chip trạng thái tra + ghi chú của BE. 403 → khối tự ẩn.
 */
export function TodayPanel({ enabled }: { enabled: boolean }) {
  const today = useToday(enabled);
  if (today.isPending) return <Skeleton aria-label={L.today} className="h-16 w-full" />;
  if (today.isError) {
    if (isForbidden(today.error)) return null;
    return <Notice tone="warning">{assistantErrorMessage(today.error)}</Notice>;
  }
  const sections = today.data.sections;
  return (
    <section aria-label={L.today} className="space-y-2">
      <h3 className="text-ink-primary text-[0.8125rem] font-semibold">{L.today}</h3>
      {sections.length === 0 && (
        <p className="text-ink-tertiary text-[0.8125rem]">{L.todayEmpty}</p>
      )}
      {sections.map((section) => (
        <div key={section.key} className="space-y-1">
          {section.outcome !== "OK" && (
            <div className="flex flex-wrap items-center gap-1.5 text-[0.75rem]">
              <span className="text-ink-secondary font-[family-name:var(--font-mono)]">
                {section.key}
              </span>
              <AssistantChip
                tone={section.outcome === "FAILED" ? "danger" : "neutral"}
                label={labelOf(TOOL_OUTCOME_LABELS, section.outcome)}
              />
            </div>
          )}
          {section.table && <AnswerTables tables={[section.table]} />}
          {section.note && <p className="text-ink-tertiary text-[0.75rem]">{section.note}</p>}
        </div>
      ))}
    </section>
  );
}
