import { ASSISTANT_LABELS } from "@/constants/labels-assistant";

import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

import type { LucideIcon } from "lucide-react";

/**
 * Nút mở một việc của trợ lý trong chat. Trợ lý tắt ở BE (503 `ASSISTANT_UNAVAILABLE`) → nút khoá kèm tooltip "Trợ lý
 * đang tắt"; nút khoá không nhận con trỏ nên tooltip gắn vào vỏ `span` focus được.
 */
export function ChatToolButton({
  icon: Icon,
  label,
  off,
  onClick,
}: {
  icon: LucideIcon;
  label: string;
  off: boolean;
  onClick: () => void;
}) {
  const button = (
    <Button
      type="button"
      size="sm"
      variant="outline"
      disabled={off}
      onClick={onClick}
      className="rounded-(--action-radius)"
    >
      <Icon className="size-3.5" aria-hidden="true" />
      {label}
    </Button>
  );
  if (!off) return button;
  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <span tabIndex={0} aria-label={`${label}: ${ASSISTANT_LABELS.disabledTooltip}`}>
            {button}
          </span>
        </TooltipTrigger>
        <TooltipContent>{ASSISTANT_LABELS.disabledTooltip}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
