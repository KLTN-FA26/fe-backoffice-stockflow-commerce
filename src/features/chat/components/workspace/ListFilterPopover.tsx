"use client";

import { useId } from "react";
import { cn } from "cn";
import { ChevronDown, SlidersHorizontal } from "lucide-react";

import { CHAT_CONVERSATION_STATUSES, CHAT_STATUS_LABELS } from "@/constants";
import {
  CHAT_LIST_LABELS,
  CHAT_WAITING_ON,
  CHAT_WAITING_ON_LABELS,
} from "@/constants/labels-chat-workspace";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

import type { ChatWaitingOn } from "@/constants/labels-chat-workspace";
import type { WorkspaceFilters } from "./useWorkspaceFilters";

/** Trigger look shared with the sort menu: muted text, no frame (the mockup's sort line). */
export const LIST_CONTROL_TRIGGER =
  "text-ink-secondary hover:text-ink-primary focus-visible:ring-border-strong inline-flex items-center gap-1 rounded-[var(--r-sm)] text-xs focus-visible:ring-2 focus-visible:outline-none";

function Check({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (on: boolean) => void;
}) {
  const id = useId();
  return (
    <label
      htmlFor={id}
      className="text-ink-primary flex cursor-pointer items-center gap-2 py-1 text-[0.8125rem]"
    >
      <Checkbox id={id} checked={checked} onCheckedChange={(next) => onChange(next === true)} />
      {label}
    </label>
  );
}

/** "Bộ lọc" (§4.2): waiting on (several), status (one), unread, unanswered — all on the URL. */
export function ListFilterPopover({ filters }: { filters: WorkspaceFilters }) {
  const toggleWaiting = (value: ChatWaitingOn, on: boolean) =>
    filters.setWaiting(
      on ? [...filters.waiting, value] : filters.waiting.filter((w) => w !== value),
    );
  return (
    <Popover>
      <PopoverTrigger
        className={cn(
          LIST_CONTROL_TRIGGER,
          filters.filterCount > 0 && "text-ink-primary font-semibold",
        )}
      >
        <SlidersHorizontal aria-hidden className="text-dot-info size-3" />
        {CHAT_LIST_LABELS.filters}
        {filters.filterCount > 0 && <span className="tabular-nums">({filters.filterCount})</span>}
        <ChevronDown aria-hidden className="size-3" />
      </PopoverTrigger>
      <PopoverContent align="end" className="w-64 space-y-3 p-3">
        <p className="text-ink-primary text-[0.8125rem] font-semibold">
          {CHAT_LIST_LABELS.filtersTitle}
        </p>
        <fieldset className="space-y-0.5">
          <legend className="text-ink-tertiary mb-1 text-xs">
            {CHAT_LIST_LABELS.filterWaitingOn}
          </legend>
          {CHAT_WAITING_ON.filter((value) => value !== "NONE").map((value) => (
            <Check
              key={value}
              label={CHAT_WAITING_ON_LABELS[value]}
              checked={filters.waiting.includes(value)}
              onChange={(on) => toggleWaiting(value, on)}
            />
          ))}
        </fieldset>
        <fieldset>
          <legend className="text-ink-tertiary mb-1 text-xs">
            {CHAT_LIST_LABELS.filterStatus}
          </legend>
          <div className="flex flex-wrap gap-1">
            {CHAT_CONVERSATION_STATUSES.map((status) => (
              <button
                key={status}
                type="button"
                aria-pressed={filters.status === status}
                onClick={() => filters.setStatus(filters.status === status ? null : status)}
                className={cn(
                  "focus-visible:ring-border-strong rounded-full border px-2 py-0.5 text-xs focus-visible:ring-2 focus-visible:outline-none",
                  filters.status === status
                    ? "border-brand bg-brand text-ink-inverse"
                    : "border-border-default text-ink-secondary hover:bg-bg-muted",
                )}
              >
                {CHAT_STATUS_LABELS[status]}
              </button>
            ))}
          </div>
        </fieldset>
        <div className="space-y-0.5">
          <Check
            label={CHAT_LIST_LABELS.filterUnread}
            checked={filters.unread}
            onChange={filters.setUnread}
          />
          <Check
            label={CHAT_LIST_LABELS.filterUnanswered}
            checked={filters.awaitingReply}
            onChange={filters.setAwaitingReply}
          />
        </div>
        {filters.filtered && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="w-full"
            onClick={filters.reset}
          >
            {CHAT_LIST_LABELS.clearFilters}
          </Button>
        )}
      </PopoverContent>
    </Popover>
  );
}
