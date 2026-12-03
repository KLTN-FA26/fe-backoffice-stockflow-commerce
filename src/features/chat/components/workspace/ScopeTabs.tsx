"use client";

import { useRef } from "react";
import { cn } from "cn";
import { ChevronDown } from "lucide-react";
import { DropdownMenu } from "radix-ui";

import { CHAT_INBOX_SCOPE_LABELS } from "@/constants";
import { CHAT_LIST_LABELS } from "@/constants/labels-chat-workspace";
import { CHAT_SCOPE_BAR_FULL_WIDTH } from "@/constants/numbers";

import { useNarrowerThan } from "./use-narrower-than";

import type { ChatInboxScope } from "@/constants";
import type { InboxCounts } from "../../schemas";

/**
 * The first three scopes stay on the bar; the rest sit behind "Khác". A pane narrower than the full bar keeps the first
 * two, so no tab or count is ever cut.
 */
const PRIMARY: readonly ChatInboxScope[] = ["mine", "unassigned", "overdue"];

const COUNT_OF: Partial<Record<ChatInboxScope, keyof InboxCounts>> = {
  mine: "mine",
  unassigned: "queue",
  overdue: "overdue",
  mentions: "mentions",
  snoozed: "snoozed",
};

const TAB =
  "focus-visible:ring-border-strong relative -mb-px inline-flex h-9 items-center gap-1.5 text-[0.8125rem] whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:outline-none after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:rounded-full";
const ITEM =
  "text-ink-primary data-[highlighted]:bg-bg-muted flex cursor-pointer items-center justify-between gap-3 rounded-[var(--r-sm)] px-2 py-1.5 text-[0.8125rem] outline-none data-[state=checked]:font-semibold";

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
 * Scope tabs with counts (`GET /chat/inbox/counts`, D12.7): Của tôi · Hàng chờ · Quá hạn, then "Khác" with Được nhắc ·
 * Đã hẹn · Tất cả. A toggle group (aria-pressed): it filters the list in place, it does not switch tab panels.
 */
export function ScopeTabs({
  scopes,
  value,
  counts,
  onChange,
}: {
  scopes: readonly ChatInboxScope[];
  value: ChatInboxScope;
  counts: InboxCounts | undefined;
  onChange: (scope: ChatInboxScope) => void;
}) {
  const countOf = (scope: ChatInboxScope) => {
    const key = COUNT_OF[scope];
    return key && counts ? counts[key] : undefined;
  };
  const bar = useRef<HTMLDivElement>(null);
  const shown = useNarrowerThan(bar, CHAT_SCOPE_BAR_FULL_WIDTH) ? PRIMARY.slice(0, 2) : PRIMARY;
  const primary = scopes.filter((scope) => shown.includes(scope));
  const more = scopes.filter((scope) => !shown.includes(scope));
  const moreActive = more.includes(value);
  // The badge on "Khác" adds up exactly the scopes listed under it
  const moreCount = more.reduce((sum, scope) => sum + (countOf(scope) ?? 0), 0);
  const tabClass = (active: boolean) =>
    cn(
      TAB,
      active
        ? "text-ink-primary after:bg-ink-primary font-semibold"
        : "text-ink-secondary hover:text-ink-primary",
    );
  return (
    <div
      ref={bar}
      role="group"
      aria-label={CHAT_LIST_LABELS.scopes}
      className="border-border-default flex items-end gap-3 border-b"
    >
      {primary.map((scope) => (
        <button
          key={scope}
          type="button"
          aria-pressed={value === scope}
          onClick={() => onChange(scope)}
          className={tabClass(value === scope)}
        >
          {CHAT_INBOX_SCOPE_LABELS[scope]}
          <Count value={countOf(scope)} active={value === scope} />
        </button>
      ))}
      {more.length > 0 && (
        <DropdownMenu.Root modal={false}>
          <DropdownMenu.Trigger className={tabClass(moreActive)} aria-pressed={moreActive}>
            {moreActive ? CHAT_INBOX_SCOPE_LABELS[value] : CHAT_LIST_LABELS.moreScopes}
            <Count value={moreActive ? countOf(value) : moreCount} active={moreActive} />
            <ChevronDown aria-hidden className="size-3.5" />
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Content
              align="end"
              sideOffset={4}
              className="border-border-default bg-bg-surface z-(--z-dropdown) min-w-44 rounded-[var(--r-md)] border p-1 shadow-(--sh-md)"
            >
              <DropdownMenu.RadioGroup
                value={value}
                onValueChange={(next) => {
                  const scope = more.find((candidate) => candidate === next);
                  if (scope) onChange(scope);
                }}
              >
                {more.map((scope) => (
                  <DropdownMenu.RadioItem key={scope} value={scope} className={ITEM}>
                    {CHAT_INBOX_SCOPE_LABELS[scope]}
                    <Count value={countOf(scope)} active={false} />
                  </DropdownMenu.RadioItem>
                ))}
              </DropdownMenu.RadioGroup>
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
      )}
    </div>
  );
}
