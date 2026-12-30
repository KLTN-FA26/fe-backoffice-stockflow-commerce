import { CONTRACT_DRAFTING_LABELS } from "@/constants/labels-contract-drafting";

/** "Gợi ý" beside a value nobody typed (the BE's default when the contract is drawn up, the day the customer asked for). */
export function SuggestedMark() {
  return (
    <span className="bg-bg-muted text-ink-secondary rounded-[var(--r-sm)] px-1.5 py-px text-[0.6875rem] font-medium">
      {CONTRACT_DRAFTING_LABELS.suggested}
    </span>
  );
}
