/**
 * WF04 (owner): chốt kế hoạch xếp xe → toast có nút "Chuyến xe →" tới danh sách chuyến, các chuyến vừa tạo được làm nổi
 * (`?highlight=<loadId>,…`); một toast cho mỗi kế hoạch; không quyền xem chuyến → toast không nút.
 */
import { cleanup, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  ADMIN_ROUTES,
  SHIPMENT_PERMISSIONS,
  TOAST_MESSAGES,
  UI_LABELS,
  WF04_NEXT_STEP_LABELS,
} from "@/constants";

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
  cleanup();
  vi.restoreAllMocks();
  toast.success.mockClear();
});

const L = UI_LABELS.loadPlan.detail;
const D = UI_LABELS.loadPlan.dialog;
const PATH = `/fulfillment/load-plans/${PLAN_ID}`;
const WITH_LOADS = {
  permissions: [...ACTORS.dispatcher.permissions, SHIPMENT_PERMISSIONS.read] as PermissionCode[],
};

function renderPlan(actor: { permissions: PermissionCode[] }, initial: PlanDetail) {
  let plan = initial;
  mockLoadPlanApi(actor, {
    get: {
      [PATH]: () => plan,
      [`${PATH}/layouts`]: () => plan.vehicles.map((v) => ({ ...LAYOUT_PICKUP_KIT, seq: v.seq })),
      [`${PATH}/reconciliation`]: () => ({ pieceCheck: null, shipments: [] }),
      "/fulfillment/load-plan-candidates": () => [],
    },
    post: {
      // BE chốt: kế hoạch sang CONFIRMED, mỗi xe một chuyến PLANNED
      [`${PATH}/confirmation`]: () => {
        plan = {
          ...plan,
          status: "CONFIRMED",
          version: plan.version + 1,
          vehicles: plan.vehicles.map((v) => ({
            ...v,
            load: { loadId: `load-${v.seq}`, code: `LD-${v.seq}`, status: "PLANNED" },
          })),
        };
        return plan;
      },
    },
  });
  renderLoadPlanScreen(<LoadPlanDetail id={PLAN_ID} />);
}

async function confirmPlan(actor: { permissions: PermissionCode[] }) {
  const user = userEvent.setup();
  renderPlan(actor, planFixture());
  expect(await screen.findByText("LP-20261022-0001")).toBeInTheDocument();
  await user.click(await screen.findByRole("button", { name: L.actions.confirm }));
  await user.click(
    within(await screen.findByRole("dialog")).getByRole("button", { name: D.confirm.confirm }),
  );
  await waitFor(() => expect(toast.success).toHaveBeenCalled());
  return toast.success.mock.calls[0] as [
    string,
    undefined,
    { id?: string; action?: { label: string; href: string } },
  ];
}

describe("LoadPlanDetail — toast việc kế tiếp sau khi chốt kế hoạch", () => {
  it("có quyền xem chuyến → nút 'Chuyến xe →' tới danh sách chuyến, làm nổi các chuyến vừa tạo", async () => {
    const [title, , options] = await confirmPlan(WITH_LOADS);
    expect(title).toBe(TOAST_MESSAGES.loadPlan.confirmed);
    expect(options.id).toBe(`plan-confirmed:${PLAN_ID}`);
    expect(options.action?.label).toBe(WF04_NEXT_STEP_LABELS.afterPlanConfirmed);
    expect(options.action?.href.startsWith(`${ADMIN_ROUTES.loads.list}?highlight=load-`)).toBe(
      true,
    );
  });

  it("không có quyền xem chuyến (chỉ lập kế hoạch) → toast không có nút", async () => {
    const [, , options] = await confirmPlan(ACTORS.dispatcher);
    expect(options.action).toBeUndefined();
  });
});
