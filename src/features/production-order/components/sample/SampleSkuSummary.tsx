"use client";

import { SAMPLE_LINE_STATE_LABELS, SAMPLE_SKU_LABELS } from "@/constants";

import {
  LINE_STATE_TONE,
  sampleNextStep,
  waitingRoundCoversAll,
} from "@/features/production-order/sample-skus";

import { ToneDot } from "@/components/shared/column-helpers";

import type { SampleRounds } from "@/features/production-order/sample-schemas";

const L = SAMPLE_SKU_LABELS;

/**
 * Tóm tắt mẫu theo SKU của cả đơn (D137, BE `lines`): mỗi SKU một dòng — số thùng, trạng thái mẫu, vòng đã duyệt — và
 * một câu "việc tiếp theo" để người điều phối không phải đọc từng vòng. BE cũ không gửi `lines`, hoặc vòng đang chờ khách
 * đã nói đủ → không hiện.
 */
export function SampleSkuSummary({ view }: { view: Pick<SampleRounds, "lines" | "rounds"> }) {
  const next = sampleNextStep(view);
  if (view.lines.length === 0 || waitingRoundCoversAll(view)) return null;
  return (
    <section aria-label={L.summaryTitle} className="space-y-1.5">
      {next && <p className="text-ink-primary text-[0.8125rem] font-medium">{next}</p>}
      <ul className="flex flex-wrap gap-x-5 gap-y-1.5">
        {view.lines.map((line) => (
          <li key={line.productionOrderLineId} className="flex items-center gap-2 text-xs">
            <span className="text-ink-primary font-mono font-medium">{line.sku}</span>
            {line.name && <span className="text-ink-secondary">{line.name}</span>}
            <span className="text-ink-tertiary tabular-nums">{L.cartons(line.cartons)}</span>
            <ToneDot
              tone={LINE_STATE_TONE[line.state]}
              label={line.state === "UNKNOWN" ? line.state : SAMPLE_LINE_STATE_LABELS[line.state]}
            />
            {line.approvedInRound != null && (
              <span className="text-ink-tertiary">{L.approvedIn(line.approvedInRound)}</span>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
