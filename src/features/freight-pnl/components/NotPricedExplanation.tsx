import { FREIGHT_PNL_LABELS as L } from "@/constants/labels-freight-pnl";

import { notPricedExplanations } from "../selectors";

/** Giải thích "chưa ra giá" bằng tiếng Việt: vì sao một đơn không có lãi / lỗ và không cộng vào % của kỳ. */
export function NotPricedExplanation() {
  return (
    <details className="border-border-default bg-bg-subtle mt-3 rounded-[var(--r-sm)] border px-3 py-2 text-[0.8125rem]">
      <summary className="text-ink-primary cursor-pointer font-medium">{L.explainTitle}</summary>
      <p className="text-ink-secondary mt-2 max-w-[68ch]">{L.explainIntro}</p>
      <ul className="text-ink-secondary mt-1 list-disc space-y-0.5 pl-5">
        {notPricedExplanations().map(({ code, text }) => (
          <li key={code}>{text}</li>
        ))}
        <li>{L.noBudget}</li>
      </ul>
    </details>
  );
}
