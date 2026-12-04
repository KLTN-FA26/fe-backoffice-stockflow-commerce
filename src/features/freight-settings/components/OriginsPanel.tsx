"use client";

import { Pencil } from "lucide-react";
import { useState } from "react";

import { PRICING_LABELS as L } from "@/constants/labels-pricing-settings";
import { PRICING_COLUMNS as C, PRICING_PAGES as PAGES } from "@/constants/settings-table";

import { SettingsQueryState } from "@/components/backoffice/SettingsQueryState";
import { DetailSection } from "@/components/shared/DetailSection";
import { RowActionsMenu } from "@/components/shared/RowActionsMenu";
import { SettingsTable } from "@/components/shared/SettingsTable";
import { Button } from "@/components/ui/button";

import { useOrigins } from "../distance-queries";
import { OriginChangesHistory } from "./OriginChangesHistory";
import { OriginDialog } from "./OriginDialog";

import type { Origin } from "../distance-types";

interface OriginsPanelProps {
  canEdit: boolean;
}

export function OriginsPanel({ canEdit }: OriginsPanelProps) {
  const query = useOrigins(true);
  const [editing, setEditing] = useState<Origin | null>(null);
  return (
    <DetailSection title={L.origins} bare>
      <SettingsQueryState
        pending={query.isPending}
        error={query.error}
        retry={() => void query.refetch()}
      />
      {query.data && (
        <SettingsTable
          rows={query.data}
          pageKey={PAGES.origins}
          rowKey={(r) => r.warehouseId}
          caption={L.origins}
          columns={[
            {
              key: C.warehouseName,
              header: L.warehouse,
              cell: (r) => `${r.warehouseCode} · ${r.warehouseName}`,
            },
            { key: C.address, header: L.address, cell: (r) => r.address ?? L.unknown },
            {
              key: C.point,
              header: L.origins,
              cell: (r) =>
                r.latitude === null ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-warning-ink">{L.statuses.NO_ORIGIN}</span>
                    {canEdit && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        aria-label={L.setOriginOf(r.warehouseCode)}
                        onClick={() => setEditing(r)}
                      >
                        {L.setOrigin}
                      </Button>
                    )}
                  </div>
                ) : (
                  `${r.latitude}, ${r.longitude}`
                ),
            },
            { key: C.updatedByName, header: L.who, cell: (r) => r.updatedByName ?? L.unknown },
            {
              key: C.actions,
              header: L.action,
              cell: (r) =>
                canEdit && (
                  <RowActionsMenu
                    label={L.action}
                    actions={[{ label: L.edit, icon: Pencil, onSelect: () => setEditing(r) }]}
                  />
                ),
            },
          ]}
        />
      )}
      {query.data && <OriginChangesHistory origins={query.data} />}
      {canEdit && editing && (
        <OriginDialog
          key={`${editing.warehouseId}-${editing.version}`}
          row={editing}
          close={() => setEditing(null)}
        />
      )}
    </DetailSection>
  );
}
