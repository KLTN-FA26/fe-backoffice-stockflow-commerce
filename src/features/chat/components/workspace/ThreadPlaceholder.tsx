import { MessagesSquare } from "lucide-react";

import { CHAT_SHORTCUT_LABELS, CHAT_THREAD_LABELS } from "@/constants/labels-chat-workspace";
import { EmptyState } from "@/components/shared/EmptyState";

/**
 * `/admin/chat` with no thread selected (§4.2 `ThreadPlaceholder`): the title and a key legend of 1–3 word hints (owner
 * rule 2026-12-04), no sentence.
 */
export function ThreadPlaceholder() {
  return (
    <div className="grid h-full w-full place-items-center p-6">
      <div className="flex flex-col items-center">
        <EmptyState
          className="max-w-sm border-0 bg-transparent pb-4"
          icon={<MessagesSquare className="size-8" />}
          title={CHAT_THREAD_LABELS.placeholderTitle}
        />
        <dl
          aria-label={CHAT_SHORTCUT_LABELS.legendAria}
          className="text-ink-secondary flex flex-wrap justify-center gap-x-4 gap-y-2 text-xs"
        >
          {CHAT_SHORTCUT_LABELS.legend.map((item) => (
            <div key={item.label} className="flex items-center gap-1.5">
              <dt className="flex items-center gap-0.5">
                {item.keys.map((k) => (
                  <kbd
                    key={k}
                    className="border-border-default bg-bg-subtle text-ink-primary rounded-[var(--r-sm)] border px-1.5 py-px font-[family-name:var(--font-mono)] text-[0.6875rem]"
                  >
                    {k}
                  </kbd>
                ))}
              </dt>
              <dd>{item.label}</dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}
