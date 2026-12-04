"use client";

import { CONTRACT_SCHEDULE_LABELS } from "@/constants/labels-contract-schedule";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

/** Dưới bảng lịch giao: "Giá trị đợt" chỉ gồm hàng, nên khác tổng đơn (S06-7). */
export function BatchValueNote() {
  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="text-ink-secondary -mt-1 text-xs"
          >
            {CONTRACT_SCHEDULE_LABELS.batchValueLabel}
          </Button>
        </TooltipTrigger>
        <TooltipContent>{CONTRACT_SCHEDULE_LABELS.batchValueNote}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
