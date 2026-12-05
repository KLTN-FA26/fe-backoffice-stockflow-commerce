/**
 * LOAD-ORDER-0303: chi tiết chuyến của kế hoạch xếp xe có nút "Xem phiếu xếp hàng" ở đầu trang → phiếu xếp hàng của đúng xe
 * (`/admin/load-plans/<kế hoạch>/vehicles/<số xe>/print`). Ẩn khi chuyến không có kế hoạch hoặc thiếu quyền đọc kế hoạch xếp xe.
 */
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ADMIN_ROUTES, LOAD_PLAN_PERMISSIONS, UI_LABELS } from "@/constants";

import { FTL_ID, ftlLoad } from "../__fixtures__/ftl-load";
import { LOAD_ID, apiLoad } from "../__fixtures__/load";
import {
  SHIPPING_ACTORS as ACTORS,
  mockShippingApi,
  renderShippingScreen,
} from "../__fixtures__/render";
import { LoadScreen } from "./LoadScreen";

import type { TestActor } from "../__fixtures__/render";
import type { Load } from "../types";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

afterEach(() => {
  vi.restoreAllMocks();
  sessionStorage.clear();
});

const L = UI_LABELS.shipping;
const withPlanAccess = (actor: TestActor): TestActor => ({
  permissions: [...actor.permissions, LOAD_PLAN_PERMISSIONS.viewPage, LOAD_PLAN_PERMISSIONS.read],
});

async function renderLoad(actor: TestActor, load: Load, id: string) {
  mockShippingApi(actor, { get: { [`/fulfillment/loads/${id}`]: () => load } });
  renderShippingScreen(<LoadScreen id={id} />);
  await screen.findByRole("heading", { name: `${L.load.title} · ${load.code}` });
}

describe("Chi tiết chuyến — Xem phiếu xếp hàng", () => {
  it("chuyến của kế hoạch + có quyền đọc kế hoạch: nút dẫn tới phiếu sơ đồ của đúng xe", async () => {
    await renderLoad(withPlanAccess(ACTORS.warehouseManager), ftlLoad({ vehicleSeq: 2 }), FTL_ID);
    // Việc phụ nằm trong danh sách ▾ của nút split (quy tắc 04/12/2026)
    await userEvent
      .setup()
      .click(screen.getAllByRole("button", { name: L.pack.moreActions })[0] as HTMLElement);
    expect(await screen.findByRole("link", { name: L.load.actions.viewLayout })).toHaveAttribute(
      "href",
      ADMIN_ROUTES.loadPlans.print("lp-1", 2),
    );
  });

  it("chuyến không có kế hoạch → không có nút", async () => {
    await renderLoad(
      withPlanAccess(ACTORS.warehouseManager),
      apiLoad({ loadPlanId: undefined, loadPlanCode: undefined, vehicleSeq: undefined }),
      LOAD_ID,
    );
    expect(screen.queryByRole("link", { name: L.load.actions.viewLayout })).not.toBeInTheDocument();
  });

  it("thiếu quyền đọc kế hoạch xếp xe → không có nút (không dẫn vào trang 403)", async () => {
    await renderLoad(ACTORS.warehouseManager, ftlLoad(), FTL_ID);
    expect(screen.queryByRole("link", { name: L.load.actions.viewLayout })).not.toBeInTheDocument();
  });
});
