"use client";

import { Info } from "lucide-react";

import { CONTRACT_SCHEDULE_LABELS } from "@/constants/labels-contract-schedule";
import { ORDER_CONTRACT_LABELS } from "@/constants/labels-order-contract";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

/** Biểu tượng (i) ở tiêu đề cột "Giá trị đợt": giá trị đợt chỉ gồm hàng, nên khác tổng đơn (S06-7). */
export function BatchValueNote() {
  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            aria-label={ORDER_CONTRACT_LABELS.schedule.valueInfo}
            className="text-ink-tertiary hover:text-ink-primary focus-visible:ring-brand/30 inline-flex shrink-0 rounded-(--r-sm) outline-none focus-visible:ring-2"
          >
            <Info className="size-3.5" aria-hidden />
          </button>
        </TooltipTrigger>
        <TooltipContent>{CONTRACT_SCHEDULE_LABELS.batchValueNote}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
