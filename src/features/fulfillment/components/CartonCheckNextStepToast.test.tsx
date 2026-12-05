/**
 * WF04 (owner): kiểm thùng xong → toast có nút "Lập kế hoạch xếp xe →" tới màn lập kế hoạch với lô vừa tạo chọn sẵn (cùng
 * đích với nút trong hộp kết quả); một toast cho mỗi task; không quyền lập kế hoạch → toast không nút.
 */
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  ADMIN_ROUTES,
  LOAD_PLAN_PERMISSIONS,
  TOAST_MESSAGES,
  UI_LABELS,
  WF04_NEXT_STEP_LABELS,
} from "@/constants";

import { CARTON_CHECK_PATH, allLabeledSession } from "../__fixtures__/carton-check";
import { renderCartonCheckStation } from "../__fixtures__/carton-check-render";
import { IDENTITIES } from "../__fixtures__/render";
import { TASK_ID, WAREHOUSE_ID, apiTask } from "../__fixtures__/task";

import type { TestIdentity } from "../__fixtures__/render";
import type { CartonCheckSessionDto } from "../carton-check-types";
import type { CartonCheckState } from "../__fixtures__/carton-check-render";

const toast = vi.hoisted(() => ({
  success: vi.fn(),
  error: vi.fn(),
  warning: vi.fn(),
  info: vi.fn(),
}));
vi.mock("@/components/shared/Toast", () => ({ toast }));
const push = vi.hoisted(() => vi.fn());
const replace = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, replace }) }));

afterEach(() => {
  vi.restoreAllMocks();
  toast.success.mockClear();
  sessionStorage.clear();
});

const L = UI_LABELS.cartonCheck;
const COMPLETION = `${CARTON_CHECK_PATH}/packing-completion`;
const NUMBER = "SO-20261010-000431";

const PLANNER: TestIdentity = {
  permissions: [...IDENTITIES.warehouseStaff.permissions, LOAD_PLAN_PERMISSIONS.create],
};

/** Hoàn tất đủ thùng: BE trả task PACKED + lô giao mới, phiên COMPLETED. */
async function completeFull(
  identity: TestIdentity,
  session: CartonCheckSessionDto = allLabeledSession(),
) {
  const user = userEvent.setup();
  renderCartonCheckStation({
    identity,
    session,
    post: (state: CartonCheckState) => ({
      [COMPLETION]: () => {
        state.session = {
          ...state.session,
          status: "COMPLETED",
          shipments: [
            {
              shipmentId: "s-1",
              code: `${NUMBER}-S1`,
              status: "READY_TO_DISPATCH",
              packageCount: 2,
              partial: false,
            },
          ],
          cartons: state.session.cartons.map((c) => ({ ...c, shipmentId: "s-1" })),
        };
        return apiTask({ pickStatus: "PICKED", packStatus: "COMPLETED", shipmentId: "s-1" });
      },
    }),
  });
  await user.click(await screen.findByRole("button", { name: L.action.complete }));
  await user.click(screen.getByRole("button", { name: L.complete.submitFull }));
  await screen.findByText(L.complete.resultTitle);
}

describe("Trạm kiểm thùng — toast việc kế tiếp sau khi hoàn tất", () => {
  it("có quyền lập kế hoạch → nút 'Lập kế hoạch xếp xe →' mở màn lập kế hoạch với lô vừa tạo", async () => {
    await completeFull(PLANNER);
    expect(toast.success).toHaveBeenCalledTimes(1);
    const [title, , options] = toast.success.mock.calls[0] as [
      string,
      undefined,
      { id: string; action?: unknown },
    ];
    expect(title).toBe(TOAST_MESSAGES.cartonCheck.packed);
    expect(options.id).toBe(`carton-check-done:${TASK_ID}`);
    expect(options.action).toEqual({
      label: WF04_NEXT_STEP_LABELS.afterCartonCheck,
      href: ADMIN_ROUTES.loadPlans.createFor(WAREHOUSE_ID, "s-1"),
    });
  });

  it("không có quyền lập kế hoạch (nhân viên kho) → toast không có nút", async () => {
    await completeFull(IDENTITIES.warehouseStaff);
    expect(toast.success).toHaveBeenCalledTimes(1);
    const [, , options] = toast.success.mock.calls[0] as [string, undefined, { action?: unknown }];
    expect(options.action).toBeUndefined();
  });
});
