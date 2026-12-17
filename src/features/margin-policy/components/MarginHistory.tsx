"use client";

import { MARGIN_POLICY_LABELS as L } from "@/constants/labels-margin-policy";
import {
  MARGIN_POLICY_COLUMNS as C,
  MARGIN_POLICY_PAGES as PAGES,
} from "@/constants/margin-policy";

import { useSettingsPaging } from "@/hooks/use-settings-paging";
import { formatDateTime } from "@/lib/format/date";

import { DetailSection } from "@/components/shared/DetailSection";
import { SettingsTable } from "@/components/shared/SettingsTable";

import { MARGIN_LAYER_LABELS } from "../pending-shared";
import { useMarginChanges } from "../queries";
import { changeSubject, changeValue } from "../selectors";
import { MarginQueryState } from "./MarginQueryState";

/** The history of every layer, newest first (`GET .../margins/changes`), paged on the server. */
export function MarginHistory() {
  const paging = useSettingsPaging(PAGES.history);
  const query = useMarginChanges(paging.page, paging.size);
  return (
    <DetailSection title={L.history} bare>
      <MarginQueryState
        pending={query.isPending}
        error={query.error}
        retry={() => void query.refetch()}
        skeleton="h-40"
      />
      {query.data && (
        <SettingsTable
          rows={query.data.items}
          page={query.data}
          pageKey={PAGES.history}
          rowKey={(r) => r.id}
          caption={L.history}
          columns={[
            {
              key: C.changedAt,
              header: L.changedAt,
              cell: (r) => <span className="tabular-nums">{formatDateTime(r.changedAt)}</span>,
            },
            { key: C.changedBy, header: L.changedBy, cell: (r) => r.changedByName ?? L.unknown },
            { key: C.layer, header: L.layer, cell: (r) => MARGIN_LAYER_LABELS[r.layer] },
            { key: C.subject, header: L.subject, cell: changeSubject },
            { key: C.field, header: L.field, cell: (r) => L.fields[r.field] },
            {
              key: C.before,
              header: L.before,
              align: "right",
              cell: (r) => <span className="tabular-nums">{changeValue(r, "before")}</span>,
            },
            {
              key: C.after,
              header: L.after,
              align: "right",
              cell: (r) => <span className="tabular-nums">{changeValue(r, "after")}</span>,
            },
            { key: C.note, header: L.note, cell: (r) => r.note ?? L.unknown },
          ]}
        />
      )}
    </DetailSection>
  );
}
