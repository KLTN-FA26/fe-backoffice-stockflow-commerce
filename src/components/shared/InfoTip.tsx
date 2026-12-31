"use client";

import { Info } from "lucide-react";

import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

/** The (i) beside a label or a column's name: a long explanation on hover or focus instead of a paragraph on the page. */
export function InfoTip({ label, text }: { label: string; text: string }) {
  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            aria-label={label}
            className="text-ink-tertiary hover:text-ink-primary focus-visible:ring-brand/30 inline-flex shrink-0 rounded-(--r-sm) outline-none focus-visible:ring-2"
          >
            <Info className="size-3.5" aria-hidden />
          </button>
        </TooltipTrigger>
        <TooltipContent>{text}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
