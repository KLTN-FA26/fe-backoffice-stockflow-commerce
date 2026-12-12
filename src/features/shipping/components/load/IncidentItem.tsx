"use client";

import { useState } from "react";
import { Ban, PackageSearch } from "lucide-react";

import {
  INCIDENT_MANAGE_LABELS as M,
  INCIDENT_TYPE_LABELS,
  TRANSPORT_INCIDENT_LABELS as L,
} from "@/constants";
import { formatDateTime } from "@/lib/format/date";
import { Button } from "@/components/ui/button";

import { CancelIncidentDialog } from "../incident/CancelIncidentDialog";
import { IncidentPackagesDialog } from "../incident/IncidentPackagesDialog";
import { MONO } from "../primitives";
import { DeliveryFileLinks } from "../shipment/DeliveryFileLinks";

import type { Load, TransportIncident } from "@/features/shipping/types";

/**
 * Một sự cố vận chuyển (BR-53): loại, lô, nguyên nhân, thùng, người ghi, ảnh; sự cố đã huỷ ghi rõ. `canManage` (P6,
 * `canManageIncident`): "Sửa thùng" và "Huỷ sự cố" (chữ đỏ, cuối) — mỗi việc tự giữ hộp thoại của nó.
 */
export function IncidentItem({
  load,
  incident,
  index,
  canManage,
}: {
  load: Load;
  incident: TransportIncident;
  index: number;
  canManage: boolean;
}) {
  const [dialog, setDialog] = useState<"cancel" | "packages" | null>(null);
  const close = () => setDialog(null);
  return (
    <li className="space-y-1 py-2.5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <p className="text-ink-primary flex flex-wrap items-center gap-x-2 font-medium">
          {INCIDENT_TYPE_LABELS[incident.type] ?? incident.type}
          {incident.shipmentCode && <span className={MONO}>{incident.shipmentCode}</span>}
          {incident.cancelledAt && <span className="text-danger text-xs">{L.cancelled}</span>}
        </p>
        {canManage && (
          <div role="group" aria-label={M.actions(index + 1)} className="flex items-center gap-1">
            <Button type="button" size="sm" variant="ghost" onClick={() => setDialog("packages")}>
              <PackageSearch className="size-3.5" aria-hidden /> {M.editPackages}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="text-danger hover:text-danger"
              onClick={() => setDialog("cancel")}
            >
              <Ban className="size-3.5" aria-hidden /> {M.cancel}
            </Button>
          </div>
        )}
      </div>
      <p className="text-ink-secondary whitespace-pre-line">{incident.cause}</p>
      <p className={`text-ink-secondary text-xs ${MONO}`}>
        {incident.packages.map((pkg) => pkg.labelCode).join(", ")}
      </p>
      <p className="text-ink-tertiary text-xs tabular-nums">
        {formatDateTime(incident.recordedAt)}
        {incident.recordedByName ? ` · ${incident.recordedByName}` : ""}
        {incident.enteredByManager ? ` · ${L.byManager}` : ""}
      </p>
      <DeliveryFileLinks
        owner={{ kind: "load", id: load.loadId }}
        files={incident.photos}
        compact
      />
      {dialog === "cancel" && (
        <CancelIncidentDialog load={load} incident={incident} onClose={close} />
      )}
      {dialog === "packages" && (
        <IncidentPackagesDialog load={load} incident={incident} onClose={close} />
      )}
    </li>
  );
}
