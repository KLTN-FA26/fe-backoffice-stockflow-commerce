"use client";

import { ArrowDownUp, ChevronDown } from "lucide-react";
import { DropdownMenu } from "radix-ui";

import { CHAT_LIST_LABELS, CHAT_SORT_LABELS, CHAT_SORTS } from "@/constants/labels-chat-workspace";

import { LIST_CONTROL_TRIGGER, ListFilterPopover } from "./ListFilterPopover";

import type { WorkspaceFilters } from "./useWorkspaceFilters";

const ITEM =
  "text-ink-primary data-[highlighted]:bg-bg-muted flex cursor-pointer items-center rounded-[var(--r-sm)] px-2 py-1.5 text-[0.8125rem] outline-none data-[state=checked]:font-semibold";

/** The mockup's sort line: order on the left ("Khách chờ lâu nhất trước", D12.1), the filter popover on the right. */
export function ListControls({ filters }: { filters: WorkspaceFilters }) {
  return (
    <div className="flex items-center justify-between gap-2 px-4 pt-2.5 pb-1">
      <DropdownMenu.Root modal={false}>
        <DropdownMenu.Trigger
          className={LIST_CONTROL_TRIGGER}
          aria-label={`${CHAT_LIST_LABELS.sort}: ${CHAT_SORT_LABELS[filters.sort]}`}
        >
          <ArrowDownUp aria-hidden className="size-3" />
          {CHAT_SORT_LABELS[filters.sort]}
          <ChevronDown aria-hidden className="size-3" />
        </DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content
            align="start"
            sideOffset={4}
            className="border-border-default bg-bg-surface z-(--z-dropdown) min-w-52 rounded-[var(--r-md)] border p-1 shadow-(--sh-md)"
          >
            <DropdownMenu.Label className="text-ink-tertiary px-2 py-1 text-xs">
              {CHAT_LIST_LABELS.sort}
            </DropdownMenu.Label>
            <DropdownMenu.RadioGroup
              value={filters.sort}
              onValueChange={(next) => {
                const sort = CHAT_SORTS.find((candidate) => candidate === next);
                if (sort) filters.setSort(sort);
              }}
            >
              {CHAT_SORTS.map((sort) => (
                <DropdownMenu.RadioItem key={sort} value={sort} className={ITEM}>
                  {CHAT_SORT_LABELS[sort]}
                </DropdownMenu.RadioItem>
              ))}
            </DropdownMenu.RadioGroup>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
      <ListFilterPopover filters={filters} />
    </div>
  );
}
