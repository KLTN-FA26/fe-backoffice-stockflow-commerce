"use client";

import { useState } from "react";
import { Printer } from "lucide-react";

import {
  PUTAWAY_LABELS,
  PUTAWAY_TASK_PERMISSIONS,
  PUTAWAY_TRIP_PERMISSIONS,
  RECEIPT_CARTON_LIMITS,
  STOCK_PACKAGE_PERMISSIONS,
  WORKSPACE_PATHS,
} from "@/constants";
import { useRowHighlight } from "@/hooks/use-row-highlight";
import { useCan } from "@/lib/auth";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";
import { useWorkspaceHref } from "@/lib/workspace";
import { usePutawayTasks } from "@/features/putaway/queries";
import { filterPutawayColumns, filterPutawayTasks, sortByLpn } from "@/features/putaway/selectors";

import { LoadErrorState } from "@/components/backoffice/LoadErrorState";
import { Alert } from "@/components/shared/Alert";
import { withHeaderFilters } from "@/components/shared/ColumnHeaderFilter";
import { DataTable } from "@/components/shared/DataTable";
import { PageSkeleton } from "@/components/shared/PageSkeleton";
import { RefetchBar } from "@/components/shared/RefetchBar";
import { TOOLBAR_ACTION_CLASS } from "@/components/shared/ListToolbar";

import { putawayColumns } from "./putaway-columns";
import { putawayHeaderFilters } from "./putaway-header-filters";
import { PutawayEmpty } from "./PutawayEmpty";
import { PutawayToolbar } from "./PutawayToolbar";
import { useOpenLpnList } from "./useOpenLpnList";
import { usePutawayColumns } from "./usePutawayColumns";
import { usePutawayFilters } from "./usePutawayFilters";

const L = PUTAWAY_LABELS;

function PutawayContent() {
  const state = usePutawayFilters();
  const columns = usePutawayColumns();
  const href = useWorkspaceHref();
  const query = usePutawayTasks(state.params);
  const data = query.data;
  // Vào bằng nút của toast (`?highlight=<id nhiệm vụ>[,…]`): nhiệm vụ vừa chạm tới nổi lên rồi mờ
  const highlight = useRowHighlight(!!data);
  // Thứ tự dòng do BE quyết định (mới sửa/tạo nhất trước) — FE không xếp lại; "Cất thùng tiếp theo" tự xếp theo LPN
  // (`nextPendingTask`), không phụ thuộc thứ tự hiện
  const rows = data
    ? filterPutawayColumns(filterPutawayTasks(data.items, state.text), state.columnFilters)
    : [];
  // Lọc theo phiếu nhập mà phiếu không còn nhiệm vụ → vẫn là "lọc không ra" (kèm Bỏ bộ lọc), không phải kho trống
  const emptyKind = data?.items.length === 0 && !state.filters.receipt ? "none" : "noMatch";
  // In phiếu cất hàng (BE lpn-list, quyền inventory-stock-packages:CREATE — UI-only, BE re-check): thùng đang chọn,
  // không chọn thì mọi thùng đang hiện; tối đa 500 thùng như BE (422)
  const canPrint = useCan(STOCK_PACKAGE_PERMISSIONS.create);
  // Chọn dòng còn để xếp nhanh lên chuyến cất hàng (docs 05 §4.5) — chỉ thùng đã chọn, không lấy cả trang
  const canTrip = useCan(PUTAWAY_TRIP_PERMISSIONS.update);
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  const print = useOpenLpnList();
  const chosen = rows.filter((row) => selected.has(row.id));
  const printLpns = (chosen.length > 0 ? chosen : rows).flatMap((row) =>
    row.lpn ? [row.lpn] : [],
  );
  const tooMany = printLpns.length > RECEIPT_CARTON_LIMITS.labelsMax;
  const printAction = canPrint && (
    <button
      type="button"
      disabled={printLpns.length === 0 || tooMany || print.isPending}
      title={
        tooMany
          ? L.lpnList.tooMany(RECEIPT_CARTON_LIMITS.labelsMax)
          : printLpns.length === 0
            ? L.lpnList.empty
            : L.lpnList.hint
      }
      onClick={() => print.open(printLpns)}
      className={`border-border-default bg-bg-surface text-ink-primary hover:bg-bg-muted inline-flex items-center border font-medium disabled:cursor-not-allowed disabled:opacity-50 ${TOOLBAR_ACTION_CLASS}`}
    >
      <Printer className="text-ink-primary size-3.5" />
      {chosen.length > 0 ? L.lpnList.actionSelected(printLpns.length) : L.lpnList.action}
    </button>
  );

  return (
    <>
      <PutawayToolbar
        state={state}
        columns={columns}
        printAction={printAction}
        // Thứ tự xếp lên chuyến vẫn theo LPN như trước — chỉ thứ tự HIỆN trong danh sách theo BE
        tripLpns={sortByLpn(chosen).flatMap((row) => (row.lpn ? [row.lpn] : []))}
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
        <div className="flex flex-col gap-3">
          {data && data.totalElements > data.items.length && (
            <Alert tone="warning">{L.truncated(data.items.length, data.totalElements)}</Alert>
          )}
          <div>
            <RefetchBar
              active={query.isFetching && !!data}
              label={L.refetching}
              className="-mt-0.5"
            />
            <DataTable
              data={rows}
              columns={withHeaderFilters(
                putawayColumns(columns.visible, (id) => href(WORKSPACE_PATHS.putawayTask(id))),
                putawayHeaderFilters(state),
              )}
              rowKey={(row) => row.id}
              rowHighlight={(row) => highlight.phaseOf(row.id)}
              caption={L.title}
              stickyHeader
              selectable={canPrint || canTrip}
              selectedKeys={selected}
              onSelectionChange={setSelected}
              emptyState={
                <PutawayEmpty
                  kind={emptyKind}
                  onClearFilters={() => {
                    state.clearText();
                    state.set({ receipt: null });
                  }}
                />
              }
            />
          </div>
        </div>
      )}
    </>
  );
}

/**
 * Màn "Cất hàng" (docs 05 §4.2, trang danh sách style Vercel): thùng chờ cất của kho đang làm việc (tab theo kho) — nhân viên kho thấy mọi
 * nhiệm vụ của kho, không giao theo người (§2). Bấm LPN / nút cất để sang màn cất một thùng có bin gợi ý.
 */
export function PutawayList() {
  return (
    <div className="surface-soft">
      <h1 className="sr-only">{L.title}</h1>
      <PermissionBoundary permissions={[PUTAWAY_TASK_PERMISSIONS.read]} variant="list">
        <PutawayContent />
      </PermissionBoundary>
    </div>
  );
}
