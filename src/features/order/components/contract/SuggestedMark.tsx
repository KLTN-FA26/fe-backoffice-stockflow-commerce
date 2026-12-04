import { CONTRACT_DRAFTING_LABELS } from "@/constants/labels-contract-drafting";

/** Thẻ "Gợi ý" cạnh giá trị điền sẵn (mặc định của BE khi lập, ngày khách gợi ý) — kế hoạch 2 bước 2. */
export function SuggestedMark() {
  return (
    <span className="bg-bg-muted text-ink-secondary ml-1.5 rounded-[var(--r-sm)] px-1.5 py-px text-[0.6875rem] font-medium">
      {CONTRACT_DRAFTING_LABELS.suggested}
    </span>
  );
}
