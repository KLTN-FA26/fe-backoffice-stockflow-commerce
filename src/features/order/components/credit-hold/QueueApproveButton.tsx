import { CheckCircle2 } from "lucide-react";

import { Button } from "@/components/ui/button";

import { CREDIT_HOLD_COPY } from "./copy";

/**
 * The one job of both credit queues, on the row itself (bo-21): behind "⋯" it took the Accountant two presses for every
 * order. `label` names the order or the contract, so the buttons of two rows can be told apart.
 */
export function QueueApproveButton({
  label,
  disabled,
  title,
  onClick,
}: {
  label: string;
  disabled: boolean;
  /** Why it is off, when the row does not already say it. */
  title?: string;
  onClick: () => void;
}) {
  return (
    <Button
      type="button"
      size="xs"
      variant="outline"
      aria-label={label}
      title={title}
      disabled={disabled}
      onClick={(event) => {
        event.stopPropagation();
        onClick();
      }}
    >
      <CheckCircle2 className="text-dot-positive size-3" aria-hidden="true" />
      {CREDIT_HOLD_COPY.approve}
    </Button>
  );
}
