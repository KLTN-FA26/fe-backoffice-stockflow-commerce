import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { PRODUCTION_LABELS } from "@/constants";
import { mockProductionApi, renderProductionScreen } from "@/test/production-screen";

import { ProductionWorkspace } from "../components/ProductionWorkspace";
import {
  bePage,
  PRODUCTION_ACTORS,
  producerDto,
  productionOrder,
} from "../__fixtures__/production-order";
import { schedule } from "../__fixtures__/schedule";

import type { PermissionCode } from "@/lib/auth";

const S = PRODUCTION_LABELS.schedule;
const O = PRODUCTION_LABELS.order;

function setup(permissions: readonly PermissionCode[], searchParams = "") {
  const spies = mockProductionApi(permissions, {
    get: {
      "/production-schedule": () => schedule(),
      "/producers": () => bePage([producerDto]),
      "/production-orders": () => bePage([productionOrder({ code: "PRD-ALL-0001" })]),
    },
  });
  renderProductionScreen(<ProductionWorkspace />, "u-test", searchParams);
  return spies;
}

afterEach(() => {
  vi.restoreAllMocks();
  window.localStorage.clear();
});

describe("Trang Đơn sản xuất — gộp lịch và danh sách (docs 17 §4.12, §5.3)", () => {
  it("Điều phối sản xuất: ba tab, tab Tất cả hiện danh sách và không có nút lập thứ hai", async () => {
    const user = userEvent.setup();
    setup(PRODUCTION_ACTORS.coordinator);
    const tabs = await screen.findAllByRole("tab");
    expect(tabs.map((tab) => tab.textContent?.replace(/\d+$/, ""))).toEqual([
      S.tabs.batches,
      S.tabs.orders,
      S.tabs.all,
    ]);
    await user.click(screen.getByRole("tab", { name: S.tabs.all }));
    expect(await screen.findByText("PRD-ALL-0001")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: new RegExp(O.drawUp) })).not.toBeInTheDocument();
  });

  it("Sale (không xem được lịch): chỉ danh sách, không có tab", async () => {
    setup(PRODUCTION_ACTORS.sales);
    expect(await screen.findByText("PRD-ALL-0001")).toBeInTheDocument();
    expect(screen.queryByRole("tablist")).not.toBeInTheDocument();
  });

  it("link ?tab=all mở thẳng tab Tất cả", async () => {
    setup(PRODUCTION_ACTORS.salesManager, "?tab=all");
    const all = await screen.findByRole("tab", { name: S.tabs.all });
    expect(all).toHaveAttribute("aria-selected", "true");
    expect(await screen.findByText("PRD-ALL-0001")).toBeInTheDocument();
    expect(within(screen.getByRole("tablist")).getAllByRole("tab")).toHaveLength(3);
  });
});
