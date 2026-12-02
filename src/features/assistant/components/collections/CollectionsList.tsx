"use client";

import { useState } from "react";

import { ASSISTANT_PERMISSIONS, ASSISTANT_STORAGE_KEYS } from "@/constants/assistant";
import { ASSISTANT_LIST_LABELS, COLLECTIONS_LABELS as L } from "@/constants/labels-assistant-lists";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";

import { LoadErrorState } from "@/components/backoffice/LoadErrorState";
import { PageSkeleton } from "@/components/shared/PageSkeleton";
import { RefetchBar } from "@/components/shared/RefetchBar";
import { useAssistantUi } from "@/providers/assistant-ui";

import { useAssistantGate } from "../../gate";
import { useCollections } from "../../queries";
import { sortCollections } from "../../selectors";
import { filterCollections } from "../../selectors-lists";
import { AssistantListNoData, AssistantListNoMatch } from "../AssistantListEmpty";
import { AssistantListToolbar, columnSearchParts } from "../AssistantListToolbar";
import { useListColumns } from "../useListColumns";
import {
  COLLECTION_COLUMN_ORDER,
  DEFAULT_COLLECTION_COLUMNS,
  LOCKED_COLLECTION_COLUMNS,
  PRIORITY_OPTIONS,
} from "./collection-columns";
import { CollectionsTable } from "./CollectionsTable";
import { ReminderDraftDialog } from "./ReminderDraftDialog";
import { useCollectionFilters } from "./useCollectionFilters";

import type { CollectionItem } from "../../types";

function CollectionsContent() {
  // Gate TRƯỚC khi gọi API — chỉ là UX. Backend phải re-check (`payment-installments:READ`, contract §2.2).
  const allowed = useAssistantGate(ASSISTANT_PERMISSIONS.collections);
  const query = useCollections(allowed);
  const state = useCollectionFilters();
  const columns = useListColumns(
    ASSISTANT_STORAGE_KEYS.collectionsConfig,
    COLLECTION_COLUMN_ORDER,
    LOCKED_COLLECTION_COLUMNS,
    DEFAULT_COLLECTION_COLUMNS,
  );
  const [drafting, setDrafting] = useState<CollectionItem | null>(null);
  const { filters } = state;
  const data = query.data;
  // Lọc phía FE trên dòng đã tải: đổi lọc không gọi lại API
  const rows = data ? filterCollections(sortCollections(data.items), filters) : [];
  const col = L.column;
  return (
    <>
      <AssistantListToolbar
        search={filters.q}
        onSearchChange={(q) => state.set({ q })}
        searchPlaceholder={L.searchPlaceholder}
        columnSearch={columnSearchParts([
          [col.contract, filters.contract],
          [col.order, filters.order],
          [col.customer, filters.customer],
          [col.salesperson, filters.salesperson],
        ])}
        onClearColumnSearch={state.clearColumnSearch}
        facet={{
          title: L.priorityFilter,
          options: PRIORITY_OPTIONS,
          selected: filters.priority,
          onToggle: state.togglePriority,
          onClear: () => state.set({ priority: [] }),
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
          <CollectionsTable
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
            onDraft={setDrafting}
          />
        </div>
      )}
      {drafting && (
        // key: đổi đợt → hộp mới, nháp / lỗi của đợt trước không mang sang
        <ReminderDraftDialog
          key={drafting.installmentId}
          item={drafting}
          onClose={() => setDrafting(null)}
        />
      )}
    </>
  );
}

/**
 * Trang "Cần thu" (kế hoạch v2 FE-2, contract §2.2): các đợt quá hạn hoặc tới hạn trong 7 ngày, đợt cần đòi trước lên
 * đầu. Chỉ đọc — nháp nhắc nợ không gửi gì. Cờ `ASSISTANT_UI` tắt → không render, không lệnh mạng (route còn trả
 * `notFound()` ở server). Thiếu quyền → "Không có quyền truy cập"; BE trả 403 → "Bạn không có quyền".
 */
export function CollectionsList() {
  const flagOn = useAssistantUi();
  if (!flagOn) return null;
  // Backend phải re-check: endpoint có `@RequiresPermission` riêng, gate này chỉ là UX
  return (
    <PermissionBoundary permissions={[ASSISTANT_PERMISSIONS.collections]} variant="list">
      <div className="surface-soft">
        <h1 className="sr-only">{L.pageTitle}</h1>
        <CollectionsContent />
      </div>
    </PermissionBoundary>
  );
}
