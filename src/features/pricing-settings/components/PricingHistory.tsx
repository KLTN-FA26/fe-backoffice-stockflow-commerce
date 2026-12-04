"use client";

import { PRICING_LABELS as L } from "@/constants/labels-pricing-settings";
import { PRICING_COLUMNS as C, PRICING_PAGES as PAGES } from "@/constants/settings-table";

import { useSettingsPaging } from "@/hooks/use-settings-paging";
import { formatDateTime } from "@/lib/format/date";
import { formatMoney } from "@/lib/format/money";
import { formatRatePercent } from "@/lib/format/number";

import { SettingsQueryState } from "@/components/backoffice/SettingsQueryState";
import { DetailSection } from "@/components/shared/DetailSection";
import { SettingsTable } from "@/components/shared/SettingsTable";

import { usePlateChanges, useThresholdChanges } from "../queries";

const money = (n: number | null) => (n === null ? L.unknown : formatMoney(n, "VND"));

export function ThresholdHistory() {
  const paging = useSettingsPaging(PAGES.thresholdHistory);
  const query = useThresholdChanges(paging.page, paging.size);
  return (
    <DetailSection title={L.thresholdHistory} bare>
      <SettingsQueryState
        pending={query.isPending}
        error={query.error}
        retry={() => void query.refetch()}
      />
      {query.data && (
        <SettingsTable
          rows={query.data.items}
          page={query.data}
          pageKey={PAGES.thresholdHistory}
          rowKey={(r) => r.id}
          caption={L.thresholdHistory}
          columns={[
            { key: C.changedByName, header: L.who, cell: (r) => r.changedByName },
            { key: C.changedAt, header: L.when, cell: (r) => formatDateTime(r.changedAt) },
            {
              key: C.thresholdBefore,
              header: L.before,
              align: "right",
              cell: (r) => formatRatePercent(r.thresholdBefore),
            },
            {
              key: C.thresholdAfter,
              header: L.after,
              align: "right",
              cell: (r) => formatRatePercent(r.thresholdAfter),
            },
            { key: C.note, header: L.note, cell: (r) => r.note ?? L.unknown },
          ]}
        />
      )}
    </DetailSection>
  );
}
export function PlateHistory() {
  const paging = useSettingsPaging(PAGES.plateHistory);
  const query = usePlateChanges(paging.page, paging.size);
  return (
    <DetailSection title={L.plateHistory} bare>
      <SettingsQueryState
        pending={query.isPending}
        error={query.error}
        retry={() => void query.refetch()}
      />
      {query.data && (
        <SettingsTable
          rows={query.data.items}
          page={query.data}
          pageKey={PAGES.plateHistory}
          rowKey={(r) => r.id}
          caption={L.plateHistory}
          columns={[
            { key: C.action, header: L.action, cell: (r) => L.actions[r.action] },
            { key: C.changedByName, header: L.who, cell: (r) => r.changedByName },
            { key: C.changedAt, header: L.when, cell: (r) => formatDateTime(r.changedAt) },
            {
              key: C.amount,
              header: L.amount,
              cell: (r) =>
                `${money(r.amountBefore)} → ${money(r.amountAfter)} (${r.taxRateBefore ?? L.standardTax} → ${r.taxRateAfter ?? L.standardTax})`,
            },
            { key: C.note, header: L.note, cell: (r) => r.note ?? L.unknown },
          ]}
        />
      )}
    </DetailSection>
  );
}
