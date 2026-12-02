import { cn } from "cn";

import { toneOf } from "@/lib/status-map";
import { StatusDot } from "@/components/shared/StatusDot";

import type { SemanticTone } from "@/lib/status-map";

/** The badge's soft background of each semantic tone (design-tokens: bg ~10 % of the status colour). */
const TONE_BG: Record<SemanticTone, string> = {
  positive: "bg-positive/10",
  info: "bg-info/10",
  warning: "bg-warning/10",
  danger: "bg-danger/10",
  special: "bg-special/10",
  neutral: "bg-bg-muted",
  muted: "bg-bg-muted",
};

/**
 * A status pill of the chat workspace (D1): the `StatusDot` of a status-map key (tone never hand-picked) on that
 * tone's soft background, as the approved mockup shows. The label carries the meaning; the colour only repeats it.
 */
export function ChatStatusPill({
  toneKey,
  label,
  className,
}: {
  toneKey: string;
  label: string;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex max-w-full items-center rounded-full px-2 py-0.5",
        TONE_BG[toneOf(toneKey)],
        className,
      )}
    >
      <StatusDot
        domain="order"
        status={toneKey}
        label={label}
        className="gap-1.5 truncate text-xs"
      />
    </span>
  );
}
