"use client";

import { PRICING_LABELS as L } from "@/constants/labels-pricing-settings";
import { PRICING_COLUMNS as C, PRICING_PAGES as PAGES } from "@/constants/settings-table";

import { formatDateTime } from "@/lib/format/date";

import { SettingsQueryState } from "@/components/backoffice/SettingsQueryState";
import { DetailSection } from "@/components/shared/DetailSection";
import { SettingsTable } from "@/components/shared/SettingsTable";

import { useOriginChanges } from "../distance-queries";

import type { Origin, OriginChange } from "../distance-types";

/** A departure point in words: its address, else its coordinates; "Chưa có" before the first one was set. */
function point(address: string | null, latitude: number | null, longitude: number | null) {
  if (address) return address;
  return latitude === null || longitude === null ? L.originNone : `${latitude}, ${longitude}`;
}

/**
 * Pricing round 2 item 9 (BE `GET /freight-settings/origins/changes`): who moved a warehouse's departure point, when, from
 * where to where — newest first, the last 200. The warehouse is named from the origins list beside it.
 */
export function OriginChangesHistory({ origins }: { origins: readonly Origin[] }) {
  const query = useOriginChanges();
  const warehouse = (id: string) => {
    const row = origins.find((o) => o.warehouseId === id);
    return row ? `${row.warehouseCode} · ${row.warehouseName}` : L.unknown;
  };
  return (
    <DetailSection title={L.originHistory} bare>
      <SettingsQueryState
        pending={query.isPending}
        error={query.error}
        retry={() => void query.refetch()}
      />
      {query.data &&
        (query.data.length === 0 ? (
          <p className="text-ink-tertiary text-sm">{L.originHistoryEmpty}</p>
        ) : (
          <SettingsTable<OriginChange>
            rows={query.data}
            pageKey={PAGES.originChanges}
            rowKey={(r) => `${r.warehouseId}-${r.changedAt}`}
            caption={L.originHistory}
            columns={[
              { key: C.changedAt, header: L.when, cell: (r) => formatDateTime(r.changedAt) },
              { key: C.warehouseName, header: L.warehouse, cell: (r) => warehouse(r.warehouseId) },
              {
                key: C.before,
                header: L.originBefore,
                cell: (r) => point(r.addressBefore, r.latitudeBefore, r.longitudeBefore),
              },
              {
                key: C.after,
                header: L.originAfter,
                cell: (r) => point(r.addressAfter, r.latitudeAfter, r.longitudeAfter),
              },
              { key: C.changedByName, header: L.who, cell: (r) => r.changedByName ?? L.unknown },
            ]}
          />
        ))}
    </DetailSection>
  );
}
