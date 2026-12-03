/**
 * WEB-BACK-0303: kiểm thùng xong (đơn PACKED) → hộp kết quả có nút chính "Về đơn SO-…" cạnh "Lập kế hoạch xếp xe"; chỉ khi
 * người xem mở được màn đơn (`sales-orders:VIEW_PAGE` + `:READ`). Không tự chuyển trang.
 */
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  ADMIN_ROUTES,
  LOAD_PLAN_PERMISSIONS,
  ORDER_FLOW_LABELS,
  ORDER_PERMISSIONS,
  UI_LABELS,
} from "@/constants";

import { CARTON_CHECK_PATH, allLabeledSession, apiSession } from "../__fixtures__/carton-check";
import { renderCartonCheckStation } from "../__fixtures__/carton-check-render";
import { IDENTITIES } from "../__fixtures__/render";
import { ORDER_ID, apiTask } from "../__fixtures__/task";

import type { TestIdentity } from "../__fixtures__/render";
import type { CartonCheckSessionDto } from "../carton-check-types";
import type { CartonCheckState } from "../__fixtures__/carton-check-render";

const push = vi.hoisted(() => vi.fn());
const replace = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, replace }) }));

afterEach(() => {
  vi.restoreAllMocks();
  sessionStorage.clear();
});

const L = UI_LABELS.cartonCheck;
const COMPLETION = `${CARTON_CHECK_PATH}/packing-completion`;
const NUMBER = "SO-20261010-000431";

const PLANNER: TestIdentity = {
  permissions: [...IDENTITIES.warehouseStaff.permissions, LOAD_PLAN_PERMISSIONS.create],
};
const PLANNER_WITH_ORDER: TestIdentity = {
  permissions: [...PLANNER.permissions, ORDER_PERMISSIONS.viewPage, ORDER_PERMISSIONS.read],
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

describe("Trạm kiểm thùng — nút Về đơn sau khi hoàn tất", () => {
  it("có quyền đơn + quyền lập kế hoạch → 'Về đơn SO-…' mở chi tiết đơn, nằm cạnh 'Lập kế hoạch xếp xe'; không tự chuyển trang", async () => {
    await completeFull(PLANNER_WITH_ORDER);
    const back = screen.getByRole("link", { name: ORDER_FLOW_LABELS.backToOrder(NUMBER) });
    expect(back).toHaveAttribute("href", ADMIN_ROUTES.orders.detail(ORDER_ID));
    expect(screen.getByRole("link", { name: L.complete.planLoad })).toBeInTheDocument();
    expect(push).not.toHaveBeenCalled();
    expect(replace).not.toHaveBeenCalled();
  });

  it("không có quyền đọc đơn (nhân viên kho) → không có nút Về đơn, nút lập kế hoạch vẫn có", async () => {
    await completeFull(PLANNER);
    expect(screen.queryByRole("link", { name: /^Về đơn/ })).toBeNull();
    expect(screen.getByRole("link", { name: L.complete.planLoad })).toBeInTheDocument();
  });

  it("phiên chưa có số đơn → nhãn chung 'Về đơn hàng', không bịa số", async () => {
    await completeFull(PLANNER_WITH_ORDER, { ...allLabeledSession(), orderNumber: null });
    expect(screen.getByRole("link", { name: ORDER_FLOW_LABELS.backToOrder() })).toHaveAttribute(
      "href",
      ADMIN_ROUTES.orders.detail(ORDER_ID),
    );
  });

  it("chưa hoàn tất → chưa có nút Về đơn", async () => {
    renderCartonCheckStation({ identity: PLANNER_WITH_ORDER, session: apiSession() });
    await screen.findByText(L.notice.pendingStart);
    expect(screen.queryByRole("link", { name: /^Về đơn/ })).toBeNull();
  });
});
