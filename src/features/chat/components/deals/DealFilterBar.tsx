"use client";

import { useState } from "react";
import { cn } from "cn";
import { Check, ChevronDown } from "lucide-react";

import { CHAT_DEAL_DESIGN_KEY, CHAT_DEAL_LABELS as L } from "@/constants/labels-chat-deal";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

import { dealFilterForm, dealName, dealStage } from "../../selectors-deal";
import { useDealThread } from "./deal-thread";

import type { ReactNode } from "react";
import type { DealFilter } from "../../selectors-deal";

const CHIP =
  "focus-visible:ring-border-strong inline-flex h-7 max-w-64 shrink-0 items-center gap-1.5 rounded-full border px-2.5 text-xs whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:outline-none";
const ON = "border-brand bg-brand text-ink-inverse";
const OFF = "border-border-default text-ink-secondary hover:bg-bg-muted hover:text-ink-primary";

function Chip({
  on,
  onClick,
  count,
  mono,
  children,
}: {
  on: boolean;
  onClick: () => void;
  count?: number;
  mono?: boolean;
  children: ReactNode;
}) {
  return (
    <button type="button" aria-pressed={on} onClick={onClick} className={cn(CHIP, on ? ON : OFF)}>
      <span className={cn("truncate", mono && "font-[family-name:var(--font-mono)]")}>
        {children}
      </span>
      {count != null && (
        <span className={cn("tabular-nums", on ? "opacity-75" : "text-ink-tertiary")}>{count}</span>
      )}
    </button>
  );
}

/**
 * The thread's filter row (owner decision 2026-12-05): "Tất cả | <deal chips> | Thiết kế", one chip per deal under four
 * deals, a single "Giao dịch n ▾" dropdown from four (each item: the deal's numbers and its short status). Counts are
 * the BE's (`total`, `messageCount`). Nothing to filter (no deal, no design message) → no row.
 */
export function DealFilterBar() {
  const thread = useDealThread();
  if (!thread?.summary) return null;
  const { deals, summary, filter, setFilter } = thread;
  const designCount = summary.design?.messageCount ?? 0;
  if (deals.length === 0 && designCount === 0) return null;
  const pick = (next: DealFilter) => setFilter(next);
  return (
    <div
      role="group"
      aria-label={L.filterRow}
      className="border-border-default flex items-center gap-1.5 overflow-x-auto border-b px-4 py-2 @2xl/pane:px-6"
    >
      <Chip on={filter === null} onClick={() => pick(null)} count={summary.total}>
        {L.all}
      </Chip>
      {dealFilterForm(deals.length) === "chips" ? (
        deals.map((deal) => (
          <Chip
            key={deal.key}
            on={filter === deal.key}
            onClick={() => pick(deal.key)}
            count={deal.messageCount}
            mono
          >
            {dealName(deal)}
          </Chip>
        ))
      ) : (
        <DealMenu />
      )}
      <Chip
        on={filter === CHAT_DEAL_DESIGN_KEY}
        onClick={() => pick(CHAT_DEAL_DESIGN_KEY)}
        count={designCount}
      >
        {L.design}
      </Chip>
    </div>
  );
}

/** From four deals: one dropdown; its button names the deal chosen, else "Giao dịch n". */
function DealMenu() {
  const thread = useDealThread();
  const [open, setOpen] = useState(false);
  if (!thread) return null;
  const { deals, filter, setFilter } = thread;
  const chosen = deals.find((deal) => deal.key === filter);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-pressed={!!chosen}
          aria-label={chosen ? L.filterOn(dealName(chosen)) : L.pickDeal}
          className={cn(CHIP, chosen ? ON : OFF)}
        >
          <span className={cn("truncate", chosen && "font-[family-name:var(--font-mono)]")}>
            {chosen ? dealName(chosen) : L.deals}
          </span>
          <span className={cn("tabular-nums", chosen ? "opacity-75" : "text-ink-tertiary")}>
            {chosen ? chosen.messageCount : deals.length}
          </span>
          <ChevronDown aria-hidden className="size-3.5" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="flex w-80 flex-col gap-0.5 p-1">
        <ul aria-label={L.deals} className="flex flex-col gap-0.5">
          {deals.map((deal) => {
            const stage = dealStage(deal);
            const on = deal.key === filter;
            return (
              <li key={deal.key}>
                <button
                  type="button"
                  aria-pressed={on}
                  onClick={() => {
                    setOpen(false);
                    setFilter(deal.key);
                  }}
                  className="hover:bg-bg-muted focus-visible:bg-bg-muted flex w-full items-center gap-2 rounded-(--r-sm) px-2.5 py-1.5 text-left text-[0.8125rem] focus-visible:outline-none"
                >
                  <Check
                    aria-hidden
                    className={cn("text-ink-secondary size-3.5 shrink-0", !on && "invisible")}
                  />
                  <span className="text-ink-primary min-w-0 flex-1 truncate font-[family-name:var(--font-mono)] text-xs">
                    {dealName(deal)}
                  </span>
                  {stage && (
                    <span className="text-ink-tertiary shrink-0 text-xs">{stage.label}</span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      </PopoverContent>
    </Popover>
  );
}
