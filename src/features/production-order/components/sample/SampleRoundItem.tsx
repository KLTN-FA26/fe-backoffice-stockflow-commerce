"use client";

import { PRODUCTION_LABELS, REPRINT_REASON_LABELS, SAMPLE_ROUND_RESULT_LABELS } from "@/constants";

import { formatDate, formatDateTime } from "@/lib/format/date";

import { ToneDot } from "@/components/shared/column-helpers";

import { SampleMediaGallery } from "./SampleMediaGallery";
import { SampleRoundSkus } from "./SampleRoundSkus";

import type { SampleRound } from "@/features/production-order/sample-schemas";

const S = PRODUCTION_LABELS.sample;

function resultTone(round: SampleRound) {
  if (round.result === "APPROVED") return "positive" as const;
  if (round.result === "REPRINT_REQUESTED") return "warning" as const;
  return "info" as const;
}

/**
 * Một vòng mẫu: số vòng, kết quả, lý do in lại (+ có tính vào số lần miễn phí không), mẫu vật, rồi theo từng SKU (D137):
 * ảnh và câu trả lời của khách. Vòng BE cũ không có `skus` → ghi chú khách và ảnh của cả vòng như trước.
 */
export function SampleRoundItem({ orderId, round }: { orderId: string; round: SampleRound }) {
  const meta = [
    round.reprintReason
      ? `${S.reprintReason}: ${REPRINT_REASON_LABELS[round.reprintReason]}`
      : null,
    round.counted ? S.counted : S.notCounted,
    round.physicalSampleSentOn
      ? `${S.physicalSentOn} ${formatDate(round.physicalSampleSentOn)}`
      : null,
    `${S.openedAt} ${formatDateTime(round.openedAt)}`,
    round.answeredAt ? `${S.answeredAt} ${formatDateTime(round.answeredAt)}` : null,
  ].filter(Boolean);

  return (
    <li className="py-3">
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-ink-primary text-[0.8125rem] font-semibold">
          {S.round(round.roundNo)}
        </span>
        <ToneDot
          tone={resultTone(round)}
          label={round.result ? SAMPLE_ROUND_RESULT_LABELS[round.result] : S.waiting}
        />
      </div>
      <p className="text-ink-tertiary mt-1 text-xs">{meta.join(" · ")}</p>
      {round.skus.length > 0 ? (
        <SampleRoundSkus orderId={orderId} round={round} />
      ) : (
        <>
          {round.customerNote && (
            <p className="text-ink-secondary mt-1 text-[0.8125rem] whitespace-pre-line">
              {S.customerNote}: {round.customerNote}
            </p>
          )}
          {round.media.length === 0 ? (
            <p className="text-ink-tertiary mt-1 text-xs">{S.mediaEmpty}</p>
          ) : (
            <SampleMediaGallery orderId={orderId} round={round} />
          )}
        </>
      )}
    </li>
  );
}
