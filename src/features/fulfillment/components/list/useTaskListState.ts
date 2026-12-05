import { useCallback } from "react";
import { useRouter } from "next/navigation";
import { parseAsInteger, parseAsString, parseAsStringLiteral, useQueryState } from "nuqs";

import {
  FULFILLMENT_COLUMNS,
  PICK_API_STATUSES,
  STATION_LIST_LIMITS,
  WORKSPACE_PATHS,
} from "@/constants";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { usePageConfig } from "@/hooks/use-page-config";
import { useWorkspaceHref, useWorkspaceWarehouse } from "@/lib/workspace";
import { useFulfillmentTasks } from "@/features/fulfillment/queries";
import { filterTasksOnPage } from "@/features/fulfillment/selectors";

import {
  ALL_COLUMNS,
  LOCKED_COLUMNS,
  STORAGE_KEY,
  defaultColumns,
  defaultConfig,
  mergeStoredConfig,
  sameColumns,
} from "./constants";

import type { PickApiStatus } from "@/constants";
import type { FulfillmentTask } from "@/features/fulfillment/types";
import type { FulfillmentScope } from "../primitives";
import type { TaskPageConfig } from "./constants";

export type TaskListEmptyState = "none" | "no-tasks" | "no-match" | "invalid-page";

/**
 * State danh sách task — trang + bộ lọc trên URL (nuqs: `page`, `status`, `assignee`, ô tìm chính `q`, lọc chữ cột `taskQ` / `orderQ`), cột + số dòng trong
 * localStorage (state-persistence.md). Kho là kho của tab theo kho (đường dẫn, spec 2026-11-22). BE
 * `GET /fulfillment/tasks` lọc theo một trạng thái pick, kho, người được gán (SCRUM-466), đơn và tìm theo mã task / số
 * đơn hoặc LPN thùng đã giữ cho dòng lấy (`search`, ô tìm chính gửi sau debounce); không có sắp xếp. Trạng thái lạ trên URL →
 * coi như không lọc.
 */
export function useTaskListState(scope: FulfillmentScope, canRead: boolean) {
  const router = useRouter();
  const [page, setPage] = useQueryState("page", parseAsInteger.withDefault(1));
  const [status, setStatusParam] = useQueryState("status", parseAsStringLiteral(PICK_API_STATUSES));
  const warehouse = useWorkspaceWarehouse().id;
  const href = useWorkspaceHref();
  const [assignee, setAssigneeParam] = useQueryState("assignee", parseAsString);
  // Ô tìm chính — gửi BE `search` (mã task, số đơn, LPN) sau debounce; gõ chữ không bắn một request mỗi phím
  const [q, setQParam] = useQueryState("q", parseAsString.withDefault(""));
  const debouncedQ = useDebouncedValue(q, STATION_LIST_LIMITS.searchDebounceMs);
  // Lọc chữ trên header cột (mỗi cột một khoá URL) — gửi BE `search`; khi cả hai ô cùng có, ô thứ hai lọc trên trang đang xem
  const [taskQ, setTaskQParam] = useQueryState("taskQ", parseAsString.withDefault(""));
  const [orderQ, setOrderQParam] = useQueryState("orderQ", parseAsString.withDefault(""));
  const { config, updateConfig } = usePageConfig<TaskPageConfig>(
    STORAGE_KEY[scope],
    defaultConfig(scope),
    mergeStoredConfig,
  );
  const query = useFulfillmentTasks(
    {
      page: Math.max(0, page - 1),
      size: config.pageSize,
      status: status ?? undefined,
      warehouseId: warehouse,
      assignedUserId: assignee ?? undefined,
      // BE tìm MỘT chuỗi: ô tìm chính, không có thì ô lọc cột Mã task / Đơn hàng; ô lọc cột còn lại (nếu cùng có) lọc
      // tiếp trên trang đang xem
      search: debouncedQ.trim() || taskQ.trim() || orderQ.trim() || undefined,
    },
    { enabled: canRead },
  );

  const pageFiltered = taskQ.trim() !== "" || orderQ.trim() !== "";
  const searched = q.trim() !== "";
  const hasFilters = status !== null || assignee !== null || pageFiltered || searched;
  const data = query.data;
  const rows = data ? filterTasksOnPage(data.items, { task: taskQ, order: orderQ }) : [];
  const emptyState: TaskListEmptyState = !data
    ? "none"
    : data.totalElements === 0
      ? hasFilters
        ? "no-match"
        : "no-tasks"
      : data.items.length === 0
        ? "invalid-page"
        : rows.length === 0
          ? "no-match"
          : "none";

  const navigateToDetail = useCallback(
    (row: FulfillmentTask) => router.push(href(WORKSPACE_PATHS.pickingTask(row.taskId))),
    [router, href],
  );

  // Đổi lọc → về trang 1 (data-table-mode-a §5)
  const setStatus = (value: PickApiStatus | null) => {
    void setStatusParam(value);
    void setPage(1);
  };
  const setAssignee = (value: string | null) => {
    void setAssigneeParam(value);
    void setPage(1);
  };
  const setQ = (value: string) => {
    void setQParam(value || null);
    void setPage(1);
  };
  const setTaskQ = (value: string) => {
    void setTaskQParam(value || null);
    void setPage(1);
  };
  const setOrderQ = (value: string) => {
    void setOrderQParam(value || null);
    void setPage(1);
  };
  const clearFilters = () => {
    void setStatusParam(null);
    void setAssigneeParam(null);
    void setQParam(null);
    void setTaskQParam(null);
    void setOrderQParam(null);
    void setPage(1);
  };

  // Cột khoá (mã task, thao tác) luôn hiện; giữ đúng thứ tự cột gốc khi bật lại (data-table-mode-a §4.2)
  const toggleColumn = (column: string) => {
    if (LOCKED_COLUMNS.includes(column)) return;
    updateConfig((c) => ({
      ...c,
      visibleColumns: ALL_COLUMNS.filter((x) =>
        x === column ? !c.visibleColumns.includes(x) : c.visibleColumns.includes(x),
      ),
    }));
  };

  const changePageSize = (pageSize: number) => {
    updateConfig((c) => ({ ...c, pageSize }));
    void setPage(1);
  };

  const resetColumns = () => updateConfig((c) => ({ ...c, visibleColumns: defaultColumns(scope) }));

  return {
    scope,
    canRead,
    query,
    config,
    emptyState,
    status,
    warehouse,
    assignee,
    q,
    taskQ,
    orderQ,
    rows,
    pageFiltered,
    hasFilters,
    visibleColumnCount: config.visibleColumns.filter((c) => c !== FULFILLMENT_COLUMNS.ACTIONS)
      .length,
    hasColumnConfig: !sameColumns(config.visibleColumns, defaultColumns(scope)),
    setPage,
    setStatus,
    setAssignee,
    setQ,
    setTaskQ,
    setOrderQ,
    clearFilters,
    navigateToDetail,
    toggleColumn,
    changePageSize,
    resetColumns,
  };
}

export type TaskListState = ReturnType<typeof useTaskListState>;
