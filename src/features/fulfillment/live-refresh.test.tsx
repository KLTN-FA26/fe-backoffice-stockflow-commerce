/**
 * Màn lấy hàng / cất hàng tự đồng bộ: staleTime 0, làm mới nền 15 giây khi task chưa kết thúc, dừng khi xong,
 * và lần làm mới không làm mất lựa chọn đang có trên màn.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { PICKING_LIVE_REFRESH_MS } from "@/constants/live-refresh";
import { putawayLiveInterval, usePutawayTask } from "@/features/putaway/queries";

import { fulfillmentKeys, pickLiveInterval, useFulfillmentTask, usePickLines } from "./queries";

import type { ReactNode } from "react";

const getFulfillmentTask = vi.fn();
const listPickLines = vi.fn();
const getPutawayTask = vi.fn();
vi.mock("./api", () => ({
  getFulfillmentTask: (...a: unknown[]) => getFulfillmentTask(...a),
  listFulfillmentTasks: vi.fn(),
}));
vi.mock("./pick-line-api", () => ({
  listPickLines: (...a: unknown[]) => listPickLines(...a),
  getPickRoute: vi.fn(),
}));
vi.mock("@/features/putaway/api", () => ({
  getPutawayTask: (...a: unknown[]) => getPutawayTask(...a),
  listPutawayTasks: vi.fn(),
  getSuggestionPacking: vi.fn(),
}));

const TASK_ID = "task-1";

function setup() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  return { queryClient, wrapper };
}

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  getFulfillmentTask.mockReset();
  listPickLines.mockReset();
  getPutawayTask.mockReset();
});
afterEach(() => vi.useRealTimers());

describe("interval helpers", () => {
  it("polls only while the task is not finished", () => {
    expect(pickLiveInterval("Pending")).toBe(PICKING_LIVE_REFRESH_MS);
    expect(pickLiveInterval("Picking")).toBe(PICKING_LIVE_REFRESH_MS);
    for (const s of ["Staged", "Picked", "Cancelled", undefined]) {
      expect(pickLiveInterval(s)).toBe(false);
    }
    expect(putawayLiveInterval("PENDING")).toBe(PICKING_LIVE_REFRESH_MS);
    expect(putawayLiveInterval("IN_PROGRESS")).toBe(PICKING_LIVE_REFRESH_MS);
    expect(putawayLiveInterval("DONE")).toBe(false);
    expect(putawayLiveInterval("CANCELLED")).toBe(false);
  });
});

describe("useFulfillmentTask", () => {
  it("is stale immediately and refetches every 15s while picking, then stops once picked", async () => {
    getFulfillmentTask.mockResolvedValue({ taskId: TASK_ID, pickStatus: "Picking" });
    const { wrapper, queryClient } = setup();
    renderHook(() => useFulfillmentTask(TASK_ID), { wrapper });
    await waitFor(() => expect(getFulfillmentTask).toHaveBeenCalledTimes(1));
    expect(
      queryClient
        .getQueryCache()
        .find({ queryKey: fulfillmentKeys.detail(TASK_ID) })!
        .isStale(),
    ).toBe(true);

    await act(() => vi.advanceTimersByTimeAsync(PICKING_LIVE_REFRESH_MS));
    expect(getFulfillmentTask).toHaveBeenCalledTimes(2);

    getFulfillmentTask.mockResolvedValue({ taskId: TASK_ID, pickStatus: "Picked" });
    await act(() => vi.advanceTimersByTimeAsync(PICKING_LIVE_REFRESH_MS));
    expect(getFulfillmentTask).toHaveBeenCalledTimes(3);
    await act(() => vi.advanceTimersByTimeAsync(PICKING_LIVE_REFRESH_MS * 3));
    expect(getFulfillmentTask).toHaveBeenCalledTimes(3);
  });
});

describe("usePickLines", () => {
  it("follows the cached task status and keeps UI selection across refetches", async () => {
    listPickLines.mockResolvedValue([{ lineId: "a" }, { lineId: "b" }]);
    const { wrapper, queryClient } = setup();
    queryClient.setQueryData(fulfillmentKeys.detail(TASK_ID), {
      taskId: TASK_ID,
      pickStatus: "Picking",
    });

    const { result } = renderHook(
      () => {
        const lines = usePickLines(TASK_ID, true);
        const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
        return { lines, selected, setSelected };
      },
      { wrapper },
    );
    await waitFor(() => expect(result.current.lines.data).toBeDefined());
    act(() => result.current.setSelected(new Set(["b"])));

    await act(() => vi.advanceTimersByTimeAsync(PICKING_LIVE_REFRESH_MS));
    expect(listPickLines).toHaveBeenCalledTimes(2);
    expect(result.current.lines.data).toBeDefined(); // no skeleton flash
    expect([...result.current.selected]).toEqual(["b"]);

    queryClient.setQueryData(fulfillmentKeys.detail(TASK_ID), {
      taskId: TASK_ID,
      pickStatus: "Staged",
    });
    await act(() => vi.advanceTimersByTimeAsync(PICKING_LIVE_REFRESH_MS * 3));
    expect(listPickLines).toHaveBeenCalledTimes(3); // one last tick may fire, then stops
    await act(() => vi.advanceTimersByTimeAsync(PICKING_LIVE_REFRESH_MS * 3));
    expect(listPickLines).toHaveBeenCalledTimes(3);
  });
});

describe("usePutawayTask", () => {
  it("refetches every 15s while pending and stops when done", async () => {
    getPutawayTask.mockResolvedValue({ taskId: TASK_ID, status: "PENDING" });
    const { wrapper } = setup();
    renderHook(() => usePutawayTask(TASK_ID), { wrapper });
    await waitFor(() => expect(getPutawayTask).toHaveBeenCalledTimes(1));
    await act(() => vi.advanceTimersByTimeAsync(PICKING_LIVE_REFRESH_MS));
    expect(getPutawayTask).toHaveBeenCalledTimes(2);

    getPutawayTask.mockResolvedValue({ taskId: TASK_ID, status: "DONE" });
    await act(() => vi.advanceTimersByTimeAsync(PICKING_LIVE_REFRESH_MS));
    expect(getPutawayTask).toHaveBeenCalledTimes(3);
    await act(() => vi.advanceTimersByTimeAsync(PICKING_LIVE_REFRESH_MS * 3));
    expect(getPutawayTask).toHaveBeenCalledTimes(3);
  });
});
