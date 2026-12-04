import { cn } from "cn";

import { StatusDot } from "@/components/shared/StatusDot";

/**
 * A status pill of the chat workspace (D1): the shared `StatusDot` in its `pill` variant — the tone of a status-map key
 * (never hand-picked) on that tone's soft background. The label carries the meaning; the colour only repeats it.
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
    <StatusDot
      domain="order"
      status={toneKey}
      label={label}
      variant="pill"
      className={cn("gap-1.5 text-xs", className)}
    />
  );
}
