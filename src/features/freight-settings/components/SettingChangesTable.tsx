"use client";

import { FREIGHT_SETTINGS_LABELS as L } from "@/constants/labels-freight";

import { ServerTableBody } from "@/components/backoffice/ServerTableBody";
import { CollapsibleRow } from "@/components/shared/MoreToggle";

import { useConsolidationSettingChanges } from "../queries";
import { FREIGHT_SETTINGS_COPY } from "./copy";
import { HISTORY_EMPTY, SWITCH_COLUMNS } from "./setting-history-columns";
import { HISTORY_PAGE_KEYS, useHistoryPaging } from "./useHistoryPaging";

/** Nhật ký bật / tắt công tắc ghép đơn (VC-13, S6), mới nhất trước. */
function ChangesTable() {
  const page = useHistoryPaging(HISTORY_PAGE_KEYS.switch);
  const query = useConsolidationSettingChanges({ page: page.apiPage, size: page.pageSize }, true);
  return (
    <ServerTableBody
      query={query}
      canRead
      columns={SWITCH_COLUMNS}
      rowKey={(row) => row.id}
      noun={L.historyNoun}
      errorCopy={FREIGHT_SETTINGS_COPY}
      hasFilters={false}
      onClearFilters={() => page.goTo(0)}
      empty={HISTORY_EMPTY}
      pageSize={page.pageSize}
      onPageChange={page.goTo}
      onPageSizeChange={page.changePageSize}
      emptyInTable
    />
  );
}

/** Closed until asked for, like the history of every settings page; a link to one of its pages opens it. */
export function ConsolidationChangesTable() {
  const page = useHistoryPaging(HISTORY_PAGE_KEYS.switch);
  return (
    <CollapsibleRow title={L.switchHistory} defaultOpen={page.apiPage > 0}>
      <ChangesTable />
    </CollapsibleRow>
  );
}
