"use client";

import { Route } from "lucide-react";

import { LOAD_STATUS, UI_LABELS } from "@/constants";
import { hasLoadAction } from "@/features/shipping/lifecycle";
import { Button } from "@/components/ui/button";

import { JourneyEntry } from "./JourneyEntry";

import type { AllowedLoadAction } from "@/features/shipping/lifecycle";
import type { Load } from "@/features/shipping/types";

const J = UI_LABELS.shipping.journey;

/**
 * Khối "Hành trình" của chuyến (docs 09 §4.5, BR-51, BR-55; hợp đồng P4): các mốc tài xế bấm trên app — Rời kho, Đã tới nơi từng lô
 * giao, Về kho — cũ nhất trước, kèm người bấm, lúc bấm, nhãn "Nhập thay" (GT-16). Mốc cũ của chuyến cũ hiện chỉ đọc với nhãn cũ.
 * Chỉ hiện khi chuyến đã bàn giao / đã về kho hoặc đã có mốc. Nút "Nhập thay mốc" gate theo `recordMilestone` (quyền
 * `fulfillment-tracking-milestones:UPDATE` + còn mốc làm được lúc này); Backend phải re-check.
 */
export function JourneyCard({
  load,
  actions,
  onAdd,
}: {
  load: Load;
  actions: readonly AllowedLoadAction[];
  /** Mở hộp thoại nhập thay (sống ở màn chuyến — dải "Việc tiếp theo" cũng mở nó). */
  onAdd: () => void;
}) {
  const milestones = load.trackingMilestones ?? [];
  const left = load.status === LOAD_STATUS.DISPATCHED || load.status === LOAD_STATUS.COMPLETED;
  if (!left && milestones.length === 0) return null;
  const record = hasLoadAction(actions, "recordMilestone");
  return (
    <section
      aria-labelledby="journey-title"
      className="border-border-default bg-bg-surface rounded-[var(--card-radius)] border p-[var(--card-pad)] shadow-(--card-shadow)"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 id="journey-title" className="text-ink-primary text-[0.9375rem] font-semibold">
          {J.title}
        </h2>
        {record && (
          <Button type="button" size="sm" variant="outline" onClick={onAdd}>
            <Route className="size-3.5" aria-hidden /> {J.add}
          </Button>
        )}
      </div>
      <p className="text-ink-secondary mb-3 text-[0.8125rem]">{J.description}</p>
      {milestones.length === 0 ? (
        <p className="text-ink-tertiary text-[0.8125rem]">{J.empty}</p>
      ) : (
        <ol aria-label={J.list} className="space-y-2 text-[0.8125rem]">
          {milestones.map((entry, index) => (
            <JourneyEntry
              key={`${entry.milestone}-${entry.shipmentId ?? ""}-${index}`}
              entry={entry}
            />
          ))}
        </ol>
      )}
    </section>
  );
}
