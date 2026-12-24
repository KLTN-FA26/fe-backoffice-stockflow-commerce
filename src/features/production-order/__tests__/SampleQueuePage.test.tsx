import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  PAGE_SIZE,
  PRODUCTION_LABELS,
  PRODUCTION_SAMPLE_API,
  SAMPLE_QUEUE_LABELS,
} from "@/constants";

import { mockProductionApi, renderProductionScreen } from "@/test/production-screen";

import { PRODUCTION_ACTORS, WORKSHOP_ID, bePage } from "../__fixtures__/production-order";
import { sampleRounds, skuLine } from "../__fixtures__/sample-rounds";
import { SampleQueuePage } from "../components/sample-queue/SampleQueuePage";

import type { PermissionCode } from "@/lib/auth";

const Q = SAMPLE_QUEUE_LABELS;
const S = PRODUCTION_LABELS.sample;

const item = (id: string, state: string, extra: Record<string, unknown> = {}) => ({
  productionOrderId: id,
  code: `PRD-${id}`,
  status: state === "NEEDS_ROUND" ? "ACCEPTED" : "SAMPLE_PENDING",
  state,
  salesOrderId: `so-${id}`,
  orderNumber: `SO-${id}`,
  customerName: "Công ty Lan Anh",
  workshopId: WORKSHOP_ID,
  workshopName: "Xưởng In Minh Phát",
  needByDate: "2026-12-20",
  skuCount: 2,
  daysWaiting: 0,
  ...extra,
});

const QUEUE = {
  NEEDS_ROUND: [item("1", "NEEDS_ROUND")],
  AWAITING_CUSTOMER: [
    item("2", "AWAITING_CUSTOMER", {
      roundNo: 1,
      daysWaiting: 4,
      skus: [
        { productionOrderLineId: "line-1", sku: "CUS-TEE-001", answer: "APPROVED" },
        { productionOrderLineId: "line-2", sku: "CUS-CUP-002" },
      ],
    }),
    item("3", "AWAITING_CUSTOMER", { roundNo: 1, daysWaiting: 1 }),
  ],
  REPRINT_REQUESTED: [item("4", "REPRINT_REQUESTED", { roundNo: 2 })],
} as Record<string, unknown[]>;

function setup(permissions: readonly PermissionCode[], searchParams = "") {
  const spies = mockProductionApi(permissions, {
    get: {
      [PRODUCTION_SAMPLE_API.queue]: (params) => {
        // BE: `state` vắng = mọi trạng thái
        const state = (params as { state?: string }).state;
        const rows = state ? (QUEUE[state] ?? []) : Object.values(QUEUE).flat();
        return bePage(rows);
      },
      "/production-orders/1/sample-rounds": () =>
        sampleRounds({
          productionOrderId: "1",
          status: "ACCEPTED",
          rounds: [],
          waitingRoundId: null,
          lines: [skuLine(0, "NOT_SHOWN"), skuLine(1, "NOT_SHOWN")],
        }),
    },
  });
  renderProductionScreen(<SampleQueuePage />, "u-test", searchParams);
  return spies;
}

const queueCalls = (get: ReturnType<typeof setup>["get"]) =>
  get.mock.calls
    .filter(([url]) => url === PRODUCTION_SAMPLE_API.queue)
    .map(([, config]) => (config as { params: Record<string, unknown> }).params);

afterEach(() => vi.restoreAllMocks());

describe("Việc mẫu in (D137)", () => {
  it("mở ở ngăn Tất cả (đứng đầu, không gửi state): mọi việc, có cột Việc cần làm; chọn ngăn khác thì gửi state", async () => {
    const user = userEvent.setup();
    const { get } = setup(PRODUCTION_ACTORS.coordinator);
    const tabs = await screen.findByRole("tablist", { name: Q.tabsLabel });
    const all = within(tabs).getAllByRole("tab");
    expect(all[0]).toHaveTextContent(new RegExp(`^${Q.tabs.ALL}`));
    expect(all[0]).toHaveAttribute("aria-selected", "true");
    await screen.findByText("PRD-1");
    // Đủ 4 dòng của 3 ngăn, thứ tự đúng như BE trả (FE không xếp lại)
    expect(
      screen
        .getAllByRole("row")
        .slice(1)
        .map((r) => r.textContent?.match(/PRD-\d/)?.[0]),
    ).toEqual(["PRD-1", "PRD-2", "PRD-3", "PRD-4"]);
    expect(screen.getByRole("columnheader", { name: Q.columns.state })).toBeInTheDocument();
    expect(screen.getByText(Q.tabHints.ALL)).toBeInTheDocument();
    expect(queueCalls(get).some((p) => p.state === undefined && p.size !== 1)).toBe(true);
    expect(
      queueCalls(get)
        .filter((p) => p.size !== 1)
        .every((p) => p.state === undefined),
    ).toBe(true);
    await user.click(within(tabs).getByRole("tab", { name: new RegExp(Q.tabs.REPRINT_REQUESTED) }));
    await screen.findByText("PRD-4");
    expect(screen.queryByText("PRD-1")).toBeNull();
    expect(screen.queryByRole("columnheader", { name: Q.columns.state })).toBeNull();
    expect(queueCalls(get)).toContainEqual(
      expect.objectContaining({ state: "REPRINT_REQUESTED", page: 0, size: PAGE_SIZE.md }),
    );
  });

  it("ngăn Tất cả: số đếm của từng ngăn; nút Mở vòng 1 trên dòng mở thẳng hộp tải mẫu vòng 1 của đơn", async () => {
    const user = userEvent.setup();
    setup(PRODUCTION_ACTORS.coordinator);
    const tabs = await screen.findByRole("tablist", { name: Q.tabsLabel });
    await waitFor(() =>
      expect(
        within(tabs).getByRole("tab", { name: new RegExp(Q.tabs.AWAITING_CUSTOMER) }),
      ).toHaveTextContent("2"),
    );
    expect(await screen.findByText("PRD-1")).toBeInTheDocument();
    expect(screen.getAllByText(Q.skuCount(2)).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Xưởng In Minh Phát/).length).toBeGreaterThan(0);
    await user.click(screen.getByRole("button", { name: Q.rowAction(Q.openFirst, "PRD-1") }));
    const dialog = await screen.findByRole("dialog");
    expect(await within(dialog).findByRole("button", { name: S.submitOpen })).toBeDisabled();
    expect(within(dialog).getByText(S.openFirstDescription)).toBeInTheDocument();
  });

  it("Chờ khách duyệt: số ngày chờ, quá 2 ngày tô cảnh báo; không có nút trên dòng", async () => {
    setup(PRODUCTION_ACTORS.coordinator, "?state=AWAITING_CUSTOMER");
    expect(await screen.findByText(Q.longWait(4))).toBeInTheDocument();
    expect(screen.getByText(Q.daysWaiting(1))).toBeInTheDocument();
    expect(screen.getByText(Q.tabHints.AWAITING_CUSTOMER)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: new RegExp(Q.openFirst) })).toBeNull();
  });

  it("Cần in lại: nút Mở vòng N+1", async () => {
    setup(PRODUCTION_ACTORS.coordinator, "?state=REPRINT_REQUESTED");
    expect(
      await screen.findByRole("button", { name: Q.rowAction(Q.openNext(3), "PRD-4") }),
    ).toBeInTheDocument();
  });

  it("mọi người đọc được đơn đều thấy tên xưởng; Sale không có nút việc", async () => {
    setup(PRODUCTION_ACTORS.sales);
    await screen.findByText("PRD-1");
    expect(screen.getByRole("columnheader", { name: Q.columns.workshop })).toBeInTheDocument();
    expect(screen.getAllByText(/Xưởng In Minh Phát/).length).toBeGreaterThan(0);
    expect(screen.queryByRole("button", { name: new RegExp(Q.openFirst) })).toBeNull();
  });

  it("chỉ production-orders:READ (như BE) → mở được trang, không nút việc", async () => {
    setup(["production-orders:READ"]);
    expect(await screen.findByText("PRD-1")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: new RegExp(Q.openFirst) })).toBeNull();
  });
});
