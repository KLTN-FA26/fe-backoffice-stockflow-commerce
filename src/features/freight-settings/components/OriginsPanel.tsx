"use client";

import { useState } from "react";

import { PRICING_LABELS as L } from "@/constants/labels-pricing-settings";
import { PRICING_COLUMNS as C, PRICING_PAGES as PAGES } from "@/constants/settings-table";

import { SettingsQueryState } from "@/components/backoffice/SettingsQueryState";
import { DetailSection } from "@/components/shared/DetailSection";
import { SettingsTable } from "@/components/shared/SettingsTable";
import { Button } from "@/components/ui/button";

import { useOrigins } from "../distance-queries";
import { OriginChangesHistory } from "./OriginChangesHistory";
import { OriginDialog } from "./OriginDialog";

import type { Origin } from "../distance-types";

interface OriginsPanelProps {
  canEdit: boolean;
}

/**
 * Điểm xuất phát mỗi kho (hợp đồng Goong 04/12): đặt MỘT lần — kho đã có điểm chỉ xem, chỉ kho chưa có điểm mới có
 * "Đặt điểm kho". UI-only: Backend phải re-check (409 `FREIGHT_ORIGIN_LOCKED`).
 */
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
          // Cột điểm đứng ngay sau tên kho: trên mobile vẫn thấy "Chưa có điểm" / "Đặt điểm kho" mà không phải cuộn ngang.
          columns={[
            {
              key: C.warehouseName,
              header: L.warehouse,
              cell: (r) => `${r.warehouseCode} · ${r.warehouseName}`,
            },
            {
              key: C.point,
              header: L.origins,
              cell: (r) =>
                r.latitude === null ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-warning-ink">{L.noOrigin}</span>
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
            { key: C.address, header: L.address, cell: (r) => r.address ?? L.unknown },
            { key: C.updatedByName, header: L.who, cell: (r) => r.updatedByName ?? L.unknown },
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
