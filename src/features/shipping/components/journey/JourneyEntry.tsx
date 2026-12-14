"use client";

import { UI_LABELS } from "@/constants";
import { formatDateTime } from "@/lib/format/date";
import { carrierReportedAt, isLegacyMilestone } from "@/features/shipping/journey";
import { Badge } from "@/components/ui/badge";

import type { TrackingMilestone } from "@/features/shipping/types";

const J = UI_LABELS.shipping.journey;

/**
 * Một mốc của khối "Hành trình": tên mốc (Đã tới nơi kèm mã lô giao), người bấm, lúc bấm, nhãn "Nhập thay" khi Quản lý kho nhập thay
 * (GT-16) kèm lý do. Mốc cũ (BE #569) giữ nhãn cũ, kèm giờ bên vận chuyển báo — chỉ đọc.
 */
export function JourneyEntry({ entry }: { entry: TrackingMilestone }) {
  const legacy = isLegacyMilestone(entry);
  const reported = legacy ? carrierReportedAt(entry) : null;
  const name = J.name[entry.milestone];
  return (
    <li className="space-y-0.5">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
        <span className="text-ink-primary font-medium">
          {entry.shipmentCode ? `${name} · ${entry.shipmentCode}` : name}
        </span>
        {legacy && (
          <Badge variant="outline" className="text-ink-secondary">
            {J.legacy}
          </Badge>
        )}
        {entry.enteredOnBehalf && (
          <Badge variant="outline" className="text-warning-ink border-warning/40">
            {J.onBehalf}
          </Badge>
        )}
        {reported && (
          <span className="text-ink-secondary tabular-nums">
            {J.carrierReportedAt}: {formatDateTime(reported)}
          </span>
        )}
        {entry.recordedByName && (
          <span className="text-ink-tertiary">
            {J.recordedBy}: {entry.recordedByName}
          </span>
        )}
        {entry.recordedAt && (
          <span className="text-ink-tertiary tabular-nums">
            {J.recordedAt}: {formatDateTime(entry.recordedAt)}
          </span>
        )}
      </div>
      {entry.note && (
        <p className="text-ink-secondary">
          {J.note}: {entry.note}
        </p>
      )}
    </li>
  );
}
