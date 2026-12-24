"use client";

import { SAMPLE_SKU_LABELS } from "@/constants";
import { FINAL_ROUND_LABELS as F } from "@/constants/labels-final-round";

import { formatDateTime } from "@/lib/format/date";

import { roundMediaGroups, skuAnswer } from "@/features/production-order/sample-skus";

import { ToneDot } from "@/components/shared/column-helpers";

import { SampleMediaGallery } from "./SampleMediaGallery";

import type { SampleRound } from "@/features/production-order/sample-schemas";

const L = SAMPLE_SKU_LABELS;

/**
 * Một vòng mẫu theo từng SKU (D137): mỗi SKU — ảnh / video của nó, câu trả lời của khách (Đã duyệt / Yêu cầu in lại kèm
 * ghi chú / Chờ khách). Chưa SKU nào được trả lời thì đầu vòng đã ghi "Chờ khách duyệt", từng SKU không ghi lại. Ảnh của
 * vòng cũ chưa gắn SKU hiện một lần dưới "Ảnh chung".
 */
export function SampleRoundSkus({ orderId, round }: { orderId: string; round: SampleRound }) {
  const groups = roundMediaGroups(round);
  const answered = round.skus.some((sku) => !!sku.answer);
  return (
    <div className="mt-2 space-y-3">
      {groups.skus.map(({ sku, media }) => {
        const answer = skuAnswer(sku.answer);
        return (
          <section
            key={sku.productionOrderLineId}
            aria-label={L.skuMedia(sku.sku)}
            className="border-border-default rounded-[var(--r-sm)] border px-3 py-2"
          >
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="text-ink-primary font-mono text-[0.8125rem] font-medium">
                {sku.sku}
              </span>
              {sku.name && <span className="text-ink-secondary text-xs">{sku.name}</span>}
              {answered && <ToneDot tone={answer.tone} label={answer.label} />}
              {sku.answeredAt && (
                <span className="text-ink-tertiary text-xs tabular-nums">
                  {formatDateTime(sku.answeredAt)}
                </span>
              )}
            </div>
            {sku.note && (
              <p className="text-ink-secondary mt-1 text-[0.8125rem] whitespace-pre-line">
                {L.customerNote}: {sku.note}
              </p>
            )}
            {media.length === 0 ? (
              groups.common.length === 0 && (
                <p className="text-ink-tertiary mt-1 text-xs">{F.noMedia}</p>
              )
            ) : (
              <SampleMediaGallery
                orderId={orderId}
                round={round}
                media={media}
                label={L.skuMedia(sku.sku)}
              />
            )}
          </section>
        );
      })}
      {groups.common.length > 0 && (
        <section aria-label={L.commonMedia} className="px-1">
          <p className="text-ink-secondary text-xs font-medium">
            {L.commonMedia} <span className="text-ink-tertiary font-normal">— {L.commonHint}</span>
          </p>
          <SampleMediaGallery
            orderId={orderId}
            round={round}
            media={groups.common}
            label={L.commonMedia}
          />
        </section>
      )}
    </div>
  );
}
