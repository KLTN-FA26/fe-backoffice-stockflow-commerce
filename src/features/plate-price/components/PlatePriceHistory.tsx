"use client";

import { PLATE_PRICE_LABELS as L } from "@/constants/labels-plate-price";
import { PLATE_PRICE_COLUMNS as C, PLATE_PRICE_PAGES as PAGES } from "@/constants/plate-price";

import { useSettingsPaging } from "@/hooks/use-settings-paging";
import { formatDateTime } from "@/lib/format/date";

import { CollapsibleRow } from "@/components/shared/MoreToggle";
import { SettingsTable } from "@/components/shared/SettingsTable";
import { CELL, EmptyCell } from "@/components/shared/column-helpers";

import { usePlatePriceChanges } from "../queries";
import { changeActionLabel, moneyOrDash } from "../selectors";
import { PlatePriceQueryState } from "./PlatePriceQueryState";

const money = (value: number | null) =>
  value === null ? <EmptyCell /> : <span className={CELL.number}>{moneyOrDash(value)}</span>;

/** Every price set, changed or removed, newest first, paged on the server. */
function PlatePriceHistoryTable() {
  const paging = useSettingsPaging(PAGES.history);
  const query = usePlatePriceChanges(paging.page, paging.size);
  return (
    <>
      <PlatePriceQueryState
        pending={query.isPending}
        error={query.error}
        retry={() => void query.refetch()}
      />
      {query.data && (
        <SettingsTable
          rows={query.data.items}
          page={query.data}
          pageKey={PAGES.history}
          rowKey={(change) => change.id}
          caption={L.history}
          columns={[
            {
              key: C.changedAt,
              header: L.changedAt,
              cell: (change) => (
                <span className={CELL.date}>{formatDateTime(change.changedAt)}</span>
              ),
            },
            {
              key: C.changedBy,
              header: L.changedBy,
              className: "min-w-28 whitespace-normal",
              cell: (change) => change.changedByName ?? L.unknown,
            },
            { key: C.action, header: L.change, cell: changeActionLabel },
            {
              key: C.method,
              header: L.method,
              cell: (change) => change.methodName ?? L.unknown,
            },
            {
              key: C.productType,
              header: L.productType,
              cell: (change) =>
                change.productTypeId === null ? L.allTypes : (change.productTypeName ?? L.unknown),
            },
            {
              key: C.before,
              header: L.before,
              align: "right",
              cell: (change) => money(change.unitPriceBefore),
            },
            {
              key: C.after,
              header: L.after,
              align: "right",
              cell: (change) => money(change.unitPriceAfter),
            },
            {
              key: C.note,
              header: L.note,
              className: "min-w-48 whitespace-normal",
              cell: (change) => change.note ?? L.unknown,
            },
          ]}
        />
      )}
    </>
  );
}

/** Closed until asked for (backoffice-erp-ui 15), and only then read; a link to one of its pages opens it. */
export function PlatePriceHistory() {
  const paging = useSettingsPaging(PAGES.history);
  return (
    <CollapsibleRow title={L.history} defaultOpen={paging.page > 0}>
      <PlatePriceHistoryTable />
    </CollapsibleRow>
  );
}
