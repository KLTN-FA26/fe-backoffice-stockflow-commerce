"use client";

import { useState } from "react";

import { ASSISTANT_PERMISSIONS, ASSISTANT_STORAGE_KEYS } from "@/constants/assistant";
import { ASSISTANT_LIST_LABELS, FOLLOW_UPS_LABELS as L } from "@/constants/labels-assistant-lists";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";

import { LoadErrorState } from "@/components/backoffice/LoadErrorState";
import { PageSkeleton } from "@/components/shared/PageSkeleton";
import { RefetchBar } from "@/components/shared/RefetchBar";
import { useAssistantUi } from "@/providers/assistant-ui";

import { useAssistantGate } from "../../gate";
import { useProductionFollowUps } from "../../queries";
import { sortFollowUps } from "../../selectors";
import { filterFollowUps } from "../../selectors-lists";
import { AssistantListNoData, AssistantListNoMatch } from "../AssistantListEmpty";
import { AssistantListToolbar, columnSearchParts } from "../AssistantListToolbar";
import { useListColumns } from "../useListColumns";
import {
  DEFAULT_FOLLOW_UP_COLUMNS,
  FOLLOW_UP_COLUMN_ORDER,
  LOCKED_FOLLOW_UP_COLUMNS,
  REASON_OPTIONS,
} from "./follow-up-columns";
import { FollowUpsTable } from "./FollowUpsTable";
import { ProducerMessageDialog } from "./ProducerMessageDialog";
import { useFollowUpFilters } from "./useFollowUpFilters";

import type { FollowUpItem } from "../../types";

function FollowUpsContent() {
  // Gate TRƯỚC khi gọi API — chỉ là UX. Backend phải re-check (`production-orders:READ`, contract §3.3).
  const allowed = useAssistantGate(ASSISTANT_PERMISSIONS.productionFollowUps);
  // Soạn tin cần `production-orders:UPDATE` (contract §3.3); thiếu thì BE trả 403 — ẩn mục. Backend phải re-check.
  const canDraft = useAssistantGate(ASSISTANT_PERMISSIONS.producerMessageDraft);
  const query = useProductionFollowUps(allowed);
  const state = useFollowUpFilters();
  const columns = useListColumns(
    ASSISTANT_STORAGE_KEYS.followUpsConfig,
    FOLLOW_UP_COLUMN_ORDER,
    LOCKED_FOLLOW_UP_COLUMNS,
    DEFAULT_FOLLOW_UP_COLUMNS,
  );
  const [drafting, setDrafting] = useState<FollowUpItem | null>(null);
  const { filters } = state;
  const data = query.data;
  // Lọc phía FE trên dòng đã tải: đổi lọc không gọi lại API
  const rows = data ? filterFollowUps(sortFollowUps(data.items), filters) : [];
  const col = L.column;
  return (
    <>
      <AssistantListToolbar
        search={filters.q}
        onSearchChange={(q) => state.set({ q })}
        searchPlaceholder={L.searchPlaceholder}
        columnSearch={columnSearchParts([
          [col.code, filters.code],
          [col.producer, filters.producer],
          [col.affects, filters.affects],
        ])}
        onClearColumnSearch={state.clearColumnSearch}
        facet={{
          title: L.reasonFilter,
          options: REASON_OPTIONS,
          selected: filters.reason,
          onToggle: state.toggleReason,
          onClear: () => state.set({ reason: [] }),
        }}
        columns={columns}
        columnLabels={col}
        hasFilters={state.hasFilters}
        onResetFilters={state.reset}
        note={data?.truncated && ASSISTANT_LIST_LABELS.truncated(data.items.length, data.total)}
      />
      {query.isError ? (
        <LoadErrorState
          inline
          error={query.error}
          copy={L.errorCopy}
          onRetry={() => void query.refetch()}
        />
      ) : !data ? (
        <PageSkeleton variant="list" />
      ) : (
        <div>
          <RefetchBar active={query.isFetching} label={L.pageTitle} className="-mt-0.5" />
          <FollowUpsTable
            rows={rows}
            filters={state}
            visibleColumns={columns.visible}
            empty={
              data.items.length > 0 && state.hasFilters ? (
                <AssistantListNoMatch onClearFilters={state.reset} />
              ) : (
                <AssistantListNoData title={L.emptyTitle} description={L.emptyDescription} />
              )
            }
            onDraft={canDraft ? setDrafting : undefined}
          />
        </div>
      )}
      {drafting && canDraft && (
        // key: đổi lệnh → hộp mới, nháp / lỗi của lệnh trước không mang sang
        <ProducerMessageDialog
          key={drafting.productionOrderId}
          item={drafting}
          onClose={() => setDrafting(null)}
        />
      )}
    </>
  );
}

/**
 * Trang "Cần đôn đốc" (kế hoạch v2 FE-3, contract §3.3): lệnh sản xuất trễ / có nguy cơ trễ / sắp tới hạn, gấp nhất
 * lên đầu, kèm đợt giao bị giữ lại. Cờ `ASSISTANT_UI` tắt → không render, không lệnh mạng (route còn trả `notFound()`
 * ở server). Thiếu quyền → "Không có quyền truy cập"; BE trả 403 → "Bạn không có quyền".
 */
export function FollowUpsList() {
  const flagOn = useAssistantUi();
  if (!flagOn) return null;
  // Backend phải re-check: endpoint có `@RequiresPermission` riêng, gate này chỉ là UX
  return (
    <PermissionBoundary permissions={[ASSISTANT_PERMISSIONS.productionFollowUps]} variant="list">
      <div className="surface-soft">
        <h1 className="sr-only">{L.pageTitle}</h1>
        <FollowUpsContent />
      </div>
    </PermissionBoundary>
  );
}
