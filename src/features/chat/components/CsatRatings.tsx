import { CHAT_REPORT_LABELS as L } from "@/constants/labels-chat-report";

import { formatNumber } from "@/lib/format/number";

import { DetailPanel } from "@/components/shared/DetailPanel";

import { CSAT_CHART_MIN, csatShares } from "../selectors-report";

/**
 * How the customers' ratings of the period spread over 1 to 5 stars. A handful of ratings has no shape to show, so it is
 * one sentence; none at all is already the 0 under "Lượt đánh giá".
 */
export function CsatRatings({ distribution }: { distribution: Record<string, number> }) {
  const rows = csatShares(distribution);
  const total = rows.reduce((sum, row) => sum + row.count, 0);
  if (total === 0) return null;
  if (total < CSAT_CHART_MIN) {
    const parts = rows
      .filter((row) => row.count > 0)
      .reverse()
      .map((row) => L.ratingPart(row.star, row.count));
    return (
      <p className="text-ink-secondary text-[0.8125rem]">{L.fewRatings(total, parts.join(", "))}</p>
    );
  }
  return (
    <DetailPanel title={L.ratings} count={total}>
      <ul aria-label={L.ratings} className="max-w-xl space-y-1.5">
        {rows.map(({ star, count, share }) => (
          <li key={star} className="flex items-center gap-3 text-[0.8125rem]">
            <span className="text-ink-secondary w-12 tabular-nums">{L.star(star)}</span>
            <div className="bg-bg-muted h-2 flex-1 overflow-hidden rounded-full" aria-hidden>
              <div className="bg-accent h-full" style={{ width: `${Math.round(share * 100)}%` }} />
            </div>
            <span className="text-ink-primary w-10 text-right tabular-nums">
              {formatNumber(count)}
            </span>
          </li>
        ))}
      </ul>
    </DetailPanel>
  );
}
