"use client";

import { useState } from "react";

import { SETTINGS_LABELS as L } from "@/constants/labels-settings";
import { PRICING_COLUMNS as C, PRICING_PAGES as PAGES } from "@/constants/settings-table";

import { useSettingsPaging } from "@/hooks/use-settings-paging";
import { formatDateTime } from "@/lib/format/date";
import { formatMoney } from "@/lib/format/money";

import { SettingsQueryState } from "@/components/backoffice/SettingsQueryState";
import { DetailSection } from "@/components/shared/DetailSection";
import { SettingsTable } from "@/components/shared/SettingsTable";
import { CELL } from "@/components/shared/column-helpers";
import { Button } from "@/components/ui/button";

import { useDistanceVersions } from "../distance-queries";
import { PolicyBands } from "./DistancePolicyPanel";

import type { DistancePolicy } from "../distance-types";

export function DistanceVersions() {
  const paging = useSettingsPaging(PAGES.versions);
  const query = useDistanceVersions(paging.page, paging.size);
  const [selected, setSelected] = useState<DistancePolicy | null>(null);
  return (
    <DetailSection title={L.versions} bare>
      <SettingsQueryState
        pending={query.isPending}
        error={query.error}
        retry={() => void query.refetch()}
      />
      {query.data && (
        <SettingsTable
          rows={query.data.items}
          page={query.data}
          pageKey={PAGES.versions}
          rowKey={(r) => r.id}
          caption={L.versions}
          columns={[
            {
              key: C.versionNo,
              header: L.version,
              cell: (r) => (
                <Button variant="ghost" onClick={() => setSelected(r)}>
                  {r.versionNo}
                </Button>
              ),
            },
            {
              key: C.savedByName,
              header: L.who,
              cell: (r) => <span className={CELL.text}>{r.savedByName ?? L.unknown}</span>,
            },
            {
              key: C.savedAt,
              header: L.when,
              cell: (r) => <span className={CELL.date}>{formatDateTime(r.savedAt)}</span>,
            },
            {
              key: C.note,
              header: L.note,
              cell: (r) => <span className={CELL.text}>{r.note ?? L.unknown}</span>,
            },
          ]}
        />
      )}
      {selected && (
        <>
          <p className="text-sm">
            {L.minimumFee}: {formatMoney(selected.minimumFee, "VND")} · {L.roundingStep}:{" "}
            {formatMoney(selected.roundingStep, "VND")}
          </p>
          <PolicyBands policy={selected} pageKey={PAGES.historyBands} />
        </>
      )}
    </DetailSection>
  );
}
