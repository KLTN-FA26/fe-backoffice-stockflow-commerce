"use client";

import { FREIGHT_SETTINGS_LABELS as L } from "@/constants/labels-freight";

import { ServerTableBody } from "@/components/backoffice/ServerTableBody";
import { DetailSection } from "@/components/shared/DetailSection";

import { useBudgetSettingChanges, useConsolidationSettingChanges } from "../queries";
import { FREIGHT_SETTINGS_COPY } from "./copy";
import { BUDGET_COLUMNS, HISTORY_EMPTY, SWITCH_COLUMNS } from "./setting-history-columns";
import { HISTORY_PAGE_KEYS, useHistoryPaging } from "./useHistoryPaging";

/** Nhật ký đổi % dự phòng / ngưỡng duyệt (VC-14, S3), mới nhất trước. */
export function BudgetChangesTable() {
  const page = useHistoryPaging(HISTORY_PAGE_KEYS.budget);
  const query = useBudgetSettingChanges({ page: page.apiPage, size: page.pageSize }, true);
  return (
    <DetailSection title={L.budgetHistory} bare>
      <ServerTableBody
        query={query}
        canRead
        columns={BUDGET_COLUMNS}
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
    </DetailSection>
  );
}

/** Nhật ký bật / tắt công tắc ghép đơn (VC-13, S6), mới nhất trước. */
export function ConsolidationChangesTable() {
  const page = useHistoryPaging(HISTORY_PAGE_KEYS.switch);
  const query = useConsolidationSettingChanges({ page: page.apiPage, size: page.pageSize }, true);
  return (
    <DetailSection title={L.switchHistory} bare>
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
    </DetailSection>
  );
}
