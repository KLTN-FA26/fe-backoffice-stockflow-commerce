import { useId } from "react";

import { ASSISTANT_CHAT_LABELS as L } from "@/constants/labels-assistant-slots";

import type { ChatSummary } from "../../../types";

function SummaryList({ title, items }: { title: string; items: readonly string[] }) {
  const id = useId();
  return (
    <div className="min-w-0">
      <h3 id={id} className="text-ink-primary mb-1 text-[0.8125rem] font-semibold">
        {title}
      </h3>
      {items.length === 0 ? (
        <p className="text-ink-tertiary text-[0.8125rem]">{L.noItems}</p>
      ) : (
        <ul
          aria-labelledby={id}
          className="text-ink-primary list-disc space-y-0.5 pl-4 text-[0.8125rem]"
        >
          {items.map((item, index) => (
            <li key={`${index}-${item}`}>{item}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Ba danh sách của tóm tắt hội thoại (contract §1.3): khách hỏi gì, đã hứa gì, còn bỏ ngỏ. */
export function ChatSummaryLists({ summary }: { summary: ChatSummary }) {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
      <SummaryList title={L.customerAsks} items={summary.customerAsks} />
      <SummaryList title={L.promisesMade} items={summary.promisesMade} />
      <SummaryList title={L.openQuestions} items={summary.openQuestions} />
    </div>
  );
}
