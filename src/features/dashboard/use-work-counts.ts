"use client";

import { useQueries } from "@tanstack/react-query";

import { QUERY_TIMES } from "@/lib/api/query-client";

import { dashboardKeys } from "./queries";
import { fetchWorkQueue } from "./work-queue-api";

import type { WorkPlacement } from "./work-areas";
import type { WorkRowState } from "./work-home";
import type { WorkItemReader } from "./work-queue-item";
import type { WorkQueueRow } from "./work-queue-row";

export interface PlacedRow {
  row: WorkQueueRow;
  /** Phân hệ + mức trên lưới việc; vắng ở hàng chỉ là số trạng thái (trang quản trị). */
  placement?: WorkPlacement;
  /** Names the document of a queue of one; absent when the viewer may not open its page. */
  readItem?: WorkItemReader | undefined;
}

export interface WorkCounts {
  states: WorkRowState[];
  /** Lần tải thành công CŨ nhất (giờ cập nhật trung thực của cả trang); 0 khi chưa hàng nào có số. */
  updatedAt: number;
  /** Đọc lại số của mọi hàng. */
  refresh: { busy: boolean; run: () => void };
}

/**
 * Số của từng hàng — mỗi hàng một lệnh BE riêng, hiện dần khi về. Không thử lại tự động: hàng lỗi dừng ngay ở trạng
 * thái lỗi (nút "Thử lại" của riêng hàng đó), một lệnh chậm hay hỏng không bao giờ giữ cả trang ở trạng thái chờ.
 */
export function useWorkCounts(rows: readonly PlacedRow[]): WorkCounts {
  const results = useQueries({
    queries: rows.map(({ row }) => ({
      queryKey: dashboardKeys.workRow(row),
      queryFn: ({ signal }: { signal: AbortSignal }) => fetchWorkQueue(row, signal),
      retry: false,
      ...QUERY_TIMES.dashboard,
    })),
  });
  const states = rows.map(({ row, placement, readItem }, index): WorkRowState => {
    const result = results[index];
    const count = result?.data?.count;
    const status = result?.isError ? "error" : count === undefined ? "loading" : "ready";
    const item = count === 1 ? (readItem?.(result?.data?.first) ?? undefined) : undefined;
    return { row, placement, count, item, status, retry: () => void result?.refetch() };
  });
  const loaded = results.map((result) => result.dataUpdatedAt).filter((time) => time > 0);
  return {
    states,
    updatedAt: loaded.length > 0 ? Math.min(...loaded) : 0,
    refresh: {
      busy: results.some((result) => result.isFetching && !result.isPending),
      run: () => {
        for (const result of results) void result.refetch();
      },
    },
  };
}
