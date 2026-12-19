"use client";

import { PRODUCTION_LABELS } from "@/constants";

import { Button } from "@/components/ui/button";

import type { RouteProducer } from "@/features/production-order/route-api";

const L = PRODUCTION_LABELS.drawUp;

/**
 * Đơn theo phương án đã khoá (HOP-DONG-API 18/12 §8.3): xưởng in chỉ đọc, mỗi xưởng có dòng thiếu một nút lập. Một xưởng
 * (hoặc chưa biết xưởng) → một nút "Lập đơn nháp" như cũ. Backend phải re-check (409 PRODUCTION_ORDER_PRODUCER_NOT_ROUTED).
 */
export function RouteProducerActions({
  producers,
  disabled,
  onCancel,
  onSubmit,
}: {
  producers: readonly { producer: RouteProducer; lines: number }[];
  disabled: boolean;
  onCancel: () => void;
  onSubmit: (producerId: string | undefined) => void;
}) {
  const single = producers.length <= 1;
  return (
    <div className="flex flex-wrap items-end gap-3">
      <div className="min-w-64 flex-1 text-[0.8125rem]">
        <p className="text-ink-secondary mb-1 text-xs font-medium">
          {L.producer} · {L.fromRoute}
        </p>
        <ul className="space-y-1">
          {producers.map(({ producer, lines }) => (
            <li key={producer.id} className="flex items-center justify-between gap-3">
              <span className="text-ink-primary">
                {producer.code} · {producer.name}
                <span className="text-ink-tertiary"> · {L.routeProducerLines(lines)}</span>
              </span>
              {!single && (
                <Button
                  type="button"
                  size="sm"
                  disabled={disabled}
                  onClick={() => onSubmit(producer.id)}
                >
                  {L.submitFor(producer.code)}
                </Button>
              )}
            </li>
          ))}
        </ul>
      </div>
      <div className="flex items-center gap-2">
        <Button type="button" variant="outline" onClick={onCancel}>
          {L.cancel}
        </Button>
        {single && (
          <Button
            type="button"
            disabled={disabled}
            onClick={() => onSubmit(producers[0]?.producer.id)}
          >
            {L.submit}
          </Button>
        )}
      </div>
    </div>
  );
}
