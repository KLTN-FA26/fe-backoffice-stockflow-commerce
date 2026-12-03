/**
 * WEB-BACK-0303: sau "Chốt kế hoạch" xếp xe → mỗi đơn của kế hoạch có nút chính "Về đơn SO-…" (gộp một nút cho mỗi đơn);
 * chỉ khi người xem mở được màn đơn (`sales-orders:VIEW_PAGE` + `:READ`). Không tự chuyển trang.
 */
import { cleanup, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ADMIN_ROUTES, ORDER_FLOW_LABELS, ORDER_PERMISSIONS, UI_LABELS } from "@/constants";

import { LAYOUT_PICKUP_KIT } from "../__fixtures__/layouts";
import { PLAN_ID, planFixture } from "../__fixtures__/plans";
import {
  LOAD_PLAN_ACTORS as ACTORS,
  mockLoadPlanApi,
  renderLoadPlanScreen,
} from "../__fixtures__/render-plan";
import { LoadPlanDetail } from "./LoadPlanDetail";

import type { PermissionCode } from "@/lib/auth";
import type { PlanDetail } from "../plan-types";

// jsdom không có WebGL: hộp 3D thay bằng nhãn xe
vi.mock("./viewer/VehicleViewer", () => ({
  VehicleViewer: () => <div data-testid="viewer" />,
}));
const push = vi.hoisted(() => vi.fn());
const replace = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, replace }) }));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const L = UI_LABELS.loadPlan.detail;
const D = UI_LABELS.loadPlan.dialog;
const PATH = `/fulfillment/load-plans/${PLAN_ID}`;
const WITH_ORDER = {
  permissions: [
    ...ACTORS.dispatcher.permissions,
    ORDER_PERMISSIONS.viewPage,
    ORDER_PERMISSIONS.read,
  ] as PermissionCode[],
};

const shipmentOf = (n: number, orderNumber: string | null, orderId = `order-${n}`) => ({
  ...planFixture().shipments[0],
  shipmentId: `ship-${n}`,
  code: `${orderNumber ?? "X"}-S${n}`,
  orderId,
  orderNumber,
});

function renderPlan(actor: { permissions: PermissionCode[] }, initial: PlanDetail) {
  let plan = initial;
  const spies = mockLoadPlanApi(actor, {
    get: {
      [PATH]: () => plan,
      [`${PATH}/layouts`]: () => plan.vehicles.map((v) => ({ ...LAYOUT_PICKUP_KIT, seq: v.seq })),
      [`${PATH}/reconciliation`]: () => ({ pieceCheck: null, shipments: [] }),
      "/fulfillment/load-plan-candidates": () => [],
    },
    post: {
      // BE chốt: kế hoạch sang CONFIRMED, version +1
      [`${PATH}/confirmation`]: () => {
        plan = { ...plan, status: "CONFIRMED", version: plan.version + 1 };
        return plan;
      },
    },
  });
  renderLoadPlanScreen(<LoadPlanDetail id={PLAN_ID} />);
  return spies;
}

describe("LoadPlanDetail — nút Về đơn sau khi chốt kế hoạch", () => {
  it("bấm Chốt kế hoạch → hiện 'Về đơn SO-…' mở chi tiết đơn; không tự chuyển trang", async () => {
    const user = userEvent.setup();
    renderPlan(WITH_ORDER, planFixture());
    expect(await screen.findByText("LP-20261022-0001")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /^Về đơn/ })).toBeNull();
    await user.click(await screen.findByRole("button", { name: L.actions.confirm }));
    await user.click(
      within(await screen.findByRole("dialog")).getByRole("button", { name: D.confirm.confirm }),
    );
    const back = await screen.findByRole("link", {
      name: ORDER_FLOW_LABELS.backToOrder("SO-20261004-000001"),
    });
    expect(back).toHaveAttribute("href", ADMIN_ROUTES.orders.detail("order-1"));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(push).not.toHaveBeenCalled();
    expect(replace).not.toHaveBeenCalled();
  });

  it("nhiều đơn → mỗi đơn một nút; hai lô cùng đơn chỉ một nút; thiếu số đơn → 'Về đơn hàng'", async () => {
    renderPlan(
      WITH_ORDER,
      planFixture({
        status: "CONFIRMED",
        shipments: [
          shipmentOf(1, "SO-20261004-000001"),
          shipmentOf(2, "SO-20261004-000001", "order-1"),
          shipmentOf(3, "SO-20261004-000003"),
          shipmentOf(4, null),
        ],
      }),
    );
    const nav = await screen.findByRole("navigation", { name: ORDER_FLOW_LABELS.backToOrdersAria });
    const links = within(nav).getAllByRole("link");
    expect(links.map((link) => link.textContent?.trim())).toEqual([
      ORDER_FLOW_LABELS.backToOrder("SO-20261004-000001"),
      ORDER_FLOW_LABELS.backToOrder("SO-20261004-000003"),
      ORDER_FLOW_LABELS.backToOrder(),
    ]);
    expect(links.map((link) => link.getAttribute("href"))).toEqual([
      ADMIN_ROUTES.orders.detail("order-1"),
      ADMIN_ROUTES.orders.detail("order-3"),
      ADMIN_ROUTES.orders.detail("order-4"),
    ]);
  });

  it("không có quyền đọc đơn → không có nút (kế hoạch vẫn hiện bình thường)", async () => {
    renderPlan(ACTORS.dispatcher, planFixture({ status: "CONFIRMED" }));
    expect(await screen.findByText("LP-20261022-0001")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /^Về đơn/ })).toBeNull();
  });

  it("kế hoạch chưa chốt (PLANNED) → chưa có nút", async () => {
    renderPlan(WITH_ORDER, planFixture({ status: "PLANNED" }));
    expect(await screen.findByText("LP-20261022-0001")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /^Về đơn/ })).toBeNull();
  });
});
