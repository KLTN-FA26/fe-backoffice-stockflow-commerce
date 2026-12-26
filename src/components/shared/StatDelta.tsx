import { cn } from "cn";
import { Minus, TrendingDown, TrendingUp, type LucideIcon } from "lucide-react";

export interface StatChange {
  /** Short and signed: "+35,8%". */
  text: string;
  direction: "up" | "down" | "flat";
  /** What it is measured against ("so với kỳ trước"): the tooltip, and read out after the figure. */
  hint?: string;
}

const LOOK: Record<StatChange["direction"], { color: string; Icon: LucideIcon }> = {
  up: { color: "text-positive-ink", Icon: TrendingUp },
  down: { color: "text-danger", Icon: TrendingDown },
  flat: { color: "text-ink-tertiary", Icon: Minus },
};

/** How a figure moved against the period before it: arrow and colour, with the words for whoever cannot see either. */
export function StatDelta({ text, direction, hint }: StatChange) {
  const { color, Icon } = LOOK[direction];
  return (
    <span
      title={hint}
      className={cn(
        "flex shrink-0 items-center gap-0.5 text-[0.6875rem] font-medium tabular-nums",
        color,
      )}
    >
      <Icon className="size-3" aria-hidden />
      {text}
      {hint && <span className="sr-only"> {hint}</span>}
    </span>
  );
}
