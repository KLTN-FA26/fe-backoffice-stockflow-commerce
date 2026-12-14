"use client";

import { TriangleAlert } from "lucide-react";

import { LOAD_STATUS, TRANSPORT_INCIDENT_LABELS as L } from "@/constants";
import { canManageIncident, hasLoadAction } from "@/features/shipping/lifecycle";
import { Button } from "@/components/ui/button";

import { useShippingActor } from "../useShippingActor";
import { IncidentItem } from "./IncidentItem";

import type { AllowedLoadAction } from "@/features/shipping/lifecycle";
import type { Load } from "@/features/shipping/types";

/**
 * "Sự cố vận chuyển" của chuyến (docs 09 §4.3 bước 9, BR-53): mỗi sự cố — loại, nguyên nhân, lô, các thùng, ảnh, người ghi (tài
 * xế / Quản lý kho), lúc ghi; sự cố đã huỷ ghi rõ. Nút "Ghi sự cố" gate theo `recordIncident` (quyền
 * `fulfillment-tracking-milestones:UPDATE`); P6: huỷ / sửa thùng của từng sự cố (`canManageIncident`). Chỉ hiện khi chuyến đã rời
 * kho hoặc đã có sự cố. Backend phải re-check.
 */
export function IncidentsCard({
  load,
  actions,
  onAdd,
}: {
  load: Load;
  actions: readonly AllowedLoadAction[];
  onAdd: () => void;
}) {
  const actor = useShippingActor();
  const left = load.status === LOAD_STATUS.DISPATCHED || load.status === LOAD_STATUS.COMPLETED;
  if (!left && load.incidents.length === 0) return null;
  const canAdd = hasLoadAction(actions, "recordIncident");
  return (
    <section
      aria-labelledby="incidents-title"
      className="border-border-default bg-bg-surface rounded-[var(--card-radius)] border p-[var(--card-pad)] shadow-(--card-shadow)"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 id="incidents-title" className="text-ink-primary text-[0.9375rem] font-semibold">
          {L.title} ({load.incidents.length})
        </h2>
        {canAdd && (
          <Button type="button" size="sm" variant="outline" onClick={onAdd}>
            <TriangleAlert className="size-3.5" aria-hidden /> {L.add}
          </Button>
        )}
      </div>
      <p className="text-ink-secondary mb-3 text-[0.8125rem]">{L.description}</p>
      {load.incidents.length === 0 ? (
        <p className="text-ink-tertiary text-[0.8125rem]">{L.empty}</p>
      ) : (
        <ol aria-label={L.title} className="divide-border-default divide-y text-[0.8125rem]">
          {load.incidents.map((incident, index) => (
            <IncidentItem
              key={incident.incidentId}
              load={load}
              incident={incident}
              index={index}
              canManage={canManageIncident(load, incident, actor)}
            />
          ))}
        </ol>
      )}
    </section>
  );
}
