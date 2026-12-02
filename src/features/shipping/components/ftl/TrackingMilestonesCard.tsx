"use client";

import { useState } from "react";
import { Flag } from "lucide-react";

import { LOAD_STATUS, UI_LABELS } from "@/constants";
import { formatDateTime } from "@/lib/format/date";
import { hasLoadAction } from "@/features/shipping/lifecycle";
import { Button } from "@/components/ui/button";

import { MilestoneDialog } from "./MilestoneDialog";

import type { AllowedLoadAction } from "@/features/shipping/lifecycle";
import type { Load } from "@/features/shipping/types";

const M = UI_LABELS.shipping.ftl.milestones;

/**
 * Mốc hành trình của chuyến (docs 09 §4.5, BR-36; BE #569): hãng báo lại ngoài hệ thống, Quản lý kho ghi tay — đã lấy hàng /
 * đang giao, kèm lúc hãng báo, người ghi và lúc ghi. Danh sách chỉ đọc (ghi thêm, không sửa / xoá). Chỉ hiện khi chuyến đã
 * rời kho hoặc đã có mốc cũ. Nút ghi mốc gate theo `recordMilestone` (quyền `fulfillment-tracking-milestones:UPDATE` + chuyến
 * đã rời kho + còn mốc chưa ghi); Backend phải re-check (BR-36).
 */
export function TrackingMilestonesCard({
  load,
  actions,
}: {
  load: Load;
  actions: readonly AllowedLoadAction[];
}) {
  const [open, setOpen] = useState(false);
  const milestones = load.trackingMilestones ?? [];
  const dispatched = load.status === LOAD_STATUS.DISPATCHED;
  if (!dispatched && milestones.length === 0) return null;
  const record = hasLoadAction(actions, "recordMilestone");
  return (
    <section
      aria-labelledby="milestones-title"
      className="border-border-default bg-bg-surface rounded-[var(--card-radius)] border p-[var(--card-pad)]"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 id="milestones-title" className="text-ink-primary text-[0.9375rem] font-semibold">
          {M.title}
        </h2>
        {record && (
          <Button type="button" size="sm" variant="outline" onClick={() => setOpen(true)}>
            <Flag className="size-3.5" /> {M.add}
          </Button>
        )}
      </div>
      <p className="text-ink-secondary mb-3 text-[0.8125rem]">{M.description}</p>
      {milestones.length === 0 ? (
        <p className="text-ink-tertiary text-[0.8125rem]">{M.empty}</p>
      ) : (
        <ol aria-label={M.sort} className="space-y-2 text-[0.8125rem]">
          {milestones.map((entry) => (
            <li key={entry.milestone} className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
              <span className="text-ink-primary font-medium">{M.name[entry.milestone]}</span>
              <span className="text-ink-secondary tabular-nums">
                {M.reportedAt}: {formatDateTime(entry.reportedAt)}
              </span>
              {entry.recordedByName && (
                <span className="text-ink-tertiary">
                  {M.recordedBy}: {entry.recordedByName}
                </span>
              )}
              {entry.recordedAt && (
                <span className="text-ink-tertiary tabular-nums">
                  {M.recordedAt}: {formatDateTime(entry.recordedAt)}
                </span>
              )}
            </li>
          ))}
        </ol>
      )}
      {open && <MilestoneDialog load={load} onClose={() => setOpen(false)} />}
    </section>
  );
}
