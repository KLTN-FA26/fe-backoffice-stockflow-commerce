"use client";

import { MARGIN_POLICY_LABELS as L } from "@/constants/labels-margin-policy";
import {
  MARGIN_POLICY_COLUMNS as C,
  MARGIN_POLICY_PAGES as PAGES,
} from "@/constants/margin-policy";
import { MARGIN_LAYER_LABELS } from "@/constants/labels-quote-costing";

import { useSettingsPaging } from "@/hooks/use-settings-paging";
import { formatDateTime } from "@/lib/format/date";

import { CodeText } from "@/components/shared/CodeText";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/EmptyState";
import { CollapsibleRow } from "@/components/shared/MoreToggle";
import { SettingsTable } from "@/components/shared/SettingsTable";
import { CELL } from "@/components/shared/column-helpers";

import { useMarginChanges } from "../queries";
import { changeFilterActive, changeSubject, changeValue, labelOf } from "../selectors";
import { MarginHistoryFilters } from "./MarginHistoryFilters";
import { MarginQueryState } from "./MarginQueryState";
import { useHistoryFilter } from "./useHistoryFilter";

/**
 * The history, newest first (`GET .../margins/changes`), paged on the server and filtered by layer and days. A filter
 * matching nothing says so and offers to clear it; no history at all keeps the table's own empty state.
 */
function MarginHistoryTable() {
  const paging = useSettingsPaging(PAGES.history);
  const filters = useHistoryFilter(() => paging.goTo(0));
  const query = useMarginChanges(paging.page, paging.size, filters.filter);
  const noMatch = query.data?.items.length === 0 && changeFilterActive(filters.filter);
  return (
    <div className="space-y-3">
      <MarginHistoryFilters state={filters} />
      <MarginQueryState
        pending={query.isPending}
        error={query.error}
        retry={() => void query.refetch()}
        skeleton="h-40"
      />
      {noMatch && (
        <EmptyState
          title={L.noMatch}
          action={
            <Button variant="outline" onClick={filters.clear}>
              {L.clearFilters}
            </Button>
          }
        />
      )}
      {query.data && !noMatch && (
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
              cell: (r) => <span className={CELL.date}>{formatDateTime(r.changedAt)}</span>,
            },
            // Names, subjects and notes wrap (the cell default is one line): a long note no longer pushes the table past
            // 1160px at 1440; time, values and the layer stay on one line
            {
              key: C.changedBy,
              header: L.changedBy,
              className: "min-w-28 whitespace-normal",
              cell: (r) => r.changedByName ?? L.unknown,
            },
            { key: C.layer, header: L.layer, cell: (r) => labelOf(MARGIN_LAYER_LABELS, r.layer) },
            {
              key: C.subject,
              header: L.subject,
              className: "min-w-28 whitespace-normal",
              cell: (r) => <CodeText>{changeSubject(r)}</CodeText>,
            },
            { key: C.field, header: L.field, cell: (r) => labelOf(L.fields, r.field) },
            {
              key: C.before,
              header: L.before,
              align: "right",
              cell: (r) => (
                <span className={`${CELL.name} tabular-nums`}>{changeValue(r, "before")}</span>
              ),
            },
            {
              key: C.after,
              header: L.after,
              align: "right",
              cell: (r) => (
                <span className={`${CELL.name} tabular-nums`}>{changeValue(r, "after")}</span>
              ),
            },
            {
              key: C.note,
              header: L.note,
              className: "min-w-48 whitespace-normal",
              cell: (r) => r.note ?? L.unknown,
            },
          ]}
        />
      )}
    </div>
  );
}

/** Closed until asked for (backoffice-erp-ui 15), and only then read; a link that filters or pages the history opens it. */
export function MarginHistory() {
  const paging = useSettingsPaging(PAGES.history);
  const { filter } = useHistoryFilter(() => undefined);
  return (
    <CollapsibleRow title={L.history} defaultOpen={paging.page > 0 || changeFilterActive(filter)}>
      <MarginHistoryTable />
    </CollapsibleRow>
  );
}
