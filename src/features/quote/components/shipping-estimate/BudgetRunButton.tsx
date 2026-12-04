"use client";

import { Calculator, LoaderCircle } from "lucide-react";

import { QUOTE_SHIPPING_BUDGET_LABELS as B } from "@/constants/labels-quote-shipping";
import { Button } from "@/components/ui/button";

/**
 * "Ước tính ngân sách" (HOP-DONG-API shipping-fee-2026-12-01 §3.3 Q3): the one button of the form's budget box and of the
 * detail card, so both run the estimate the same way; what keeps it off is said beside it. The caller gates it on
 * `sales-quote-shipping-estimates:CREATE`.
 */
export function BudgetRunButton({
  disabled,
  pending,
  blocker,
  onClick,
}: {
  disabled: boolean;
  pending: boolean;
  blocker: string | null;
  onClick: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={disabled || pending}
        aria-describedby={blocker ? "quote-budget-blocker" : undefined}
        onClick={onClick}
      >
        {pending ? (
          <LoaderCircle className="size-3.5 animate-spin" aria-hidden="true" />
        ) : (
          <Calculator className="text-dot-info size-3.5" aria-hidden="true" />
        )}
        {pending ? B.running : B.run}
      </Button>
      {blocker && (
        <span id="quote-budget-blocker" className="text-ink-secondary text-xs">
          {blocker}
        </span>
      )}
    </div>
  );
}
