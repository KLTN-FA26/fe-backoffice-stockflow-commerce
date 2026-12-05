"use client";

import { cn } from "cn";

import { CHAT_INBOX_SCOPE_LABELS } from "@/constants";
import { CHAT_LIST_LABELS } from "@/constants/labels-chat-workspace";

import type { ChatInboxScope } from "@/constants";
import type { InboxCounts } from "../../schemas";

const COUNT_OF: Partial<Record<ChatInboxScope, keyof InboxCounts>> = {
  mine: "mine",
  unassigned: "queue",
};

const TAB =
  "focus-visible:ring-border-strong relative -mb-px inline-flex h-9 items-center gap-1.5 text-[0.8125rem] whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:outline-none after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:rounded-full";

function Count({ value, active }: { value: number | undefined; active: boolean }) {
  if (!value) return null;
  return (
    <span
      className={cn(
        "rounded-full px-1.5 text-[0.6875rem] leading-4 font-semibold tabular-nums",
        active ? "bg-brand text-ink-inverse" : "bg-bg-muted text-ink-secondary",
      )}
    >
      {value}
    </span>
  );
}

/**
 * At most three short tabs with counts (`GET /chat/inbox/counts`, D12.7; owner feedback 2026-12-04): Của tôi · Chưa nhận
 * · Tất cả, whichever the viewer has (`useWorkspaceFilters`). Short enough that a 300 px pane never cuts one, so there is
 * no "Khác" menu. A toggle group (aria-pressed): it filters the list in place, it does not switch tab panels.
 */
export function ScopeTabs({
  tabs,
  value,
  counts,
  onChange,
}: {
  tabs: readonly ChatInboxScope[];
  value: ChatInboxScope;
  counts: InboxCounts | undefined;
  onChange: (scope: ChatInboxScope) => void;
}) {
  const countOf = (scope: ChatInboxScope) => {
    const key = COUNT_OF[scope];
    return key && counts ? counts[key] : undefined;
  };
  return (
    <div
      role="group"
      aria-label={CHAT_LIST_LABELS.scopes}
      className="border-border-default flex items-end gap-4 border-b"
    >
      {tabs.map((scope) => {
        const active = value === scope;
        return (
          <button
            key={scope}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(scope)}
            className={cn(
              TAB,
              active
                ? "text-ink-primary after:bg-ink-primary font-semibold"
                : "text-ink-secondary hover:text-ink-primary",
            )}
          >
            {CHAT_INBOX_SCOPE_LABELS[scope]}
            <Count value={countOf(scope)} active={active} />
          </button>
        );
      })}
    </div>
  );
}
