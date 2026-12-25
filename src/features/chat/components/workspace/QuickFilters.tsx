"use client";

import { cn } from "cn";

import { CHAT_STATUS_LABELS } from "@/constants";
import { CHAT_LIST_LABELS } from "@/constants/labels-chat-workspace";

import type { WorkspaceFilters } from "./useWorkspaceFilters";

const CHIP =
  "focus-visible:ring-border-strong rounded-full border px-2.5 py-0.5 text-xs whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:outline-none";

/**
 * Three quick filters in one row (owner feedback 2026-12-04, replacing the "Bộ lọc" popover of waiting-on checkboxes and
 * status chips): Chưa đọc · Chờ tôi trả lời · Quá hạn; the lead has "Chờ quản lý xử lý" in the middle, the third group
 * counted on the lead's home page. Toggles (aria-pressed), each a BE flag on the URL. The row wraps in a narrow pane
 * rather than cut a chip.
 */
export function QuickFilters({ filters }: { filters: WorkspaceFilters }) {
  const chips = [
    {
      key: "unread",
      label: CHAT_LIST_LABELS.quickUnread,
      on: filters.unread,
      set: filters.setUnread,
    },
    filters.escalated === null
      ? {
          key: "waiting",
          label: CHAT_LIST_LABELS.quickAwaitingReply,
          on: filters.awaitingReply,
          set: filters.setAwaitingReply,
        }
      : {
          key: "waiting",
          label: CHAT_STATUS_LABELS.ESCALATED,
          on: filters.escalated,
          set: filters.setEscalated,
        },
    {
      key: "overdue",
      label: CHAT_LIST_LABELS.quickOverdue,
      on: filters.overdue,
      set: filters.setOverdue,
    },
  ];
  return (
    <div
      role="group"
      aria-label={CHAT_LIST_LABELS.quickFilters}
      className="flex flex-wrap gap-1.5 px-4 pt-2.5 pb-1"
    >
      {chips.map((chip) => (
        <button
          key={chip.key}
          type="button"
          aria-pressed={chip.on}
          onClick={() => chip.set(!chip.on)}
          className={cn(
            CHIP,
            chip.on
              ? "border-brand bg-brand text-ink-inverse"
              : "border-border-default text-ink-secondary hover:bg-bg-muted hover:text-ink-primary",
          )}
        >
          {chip.label}
        </button>
      ))}
    </div>
  );
}
