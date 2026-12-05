import { screen, waitFor, within } from "@testing-library/react";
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
  it("Điều phối sản xuất: ba tab, mở ở Tất cả (danh sách) và không có nút lập thứ hai", async () => {
    const user = userEvent.setup();
    setup(PRODUCTION_ACTORS.coordinator);
    const tabs = await screen.findAllByRole("tab");
    expect(tabs.map((tab) => tab.textContent?.replace(/\d+$/, ""))).toEqual([
      S.tabs.all,
      S.tabs.batches,
      S.tabs.orders,
    ]);
    // Mở ở "Tất cả" (mọi danh sách mở ở "Tất cả"): danh sách có sẵn, không cần bấm tab
    expect(screen.getByRole("tab", { name: S.tabs.all })).toHaveAttribute("aria-selected", "true");
    expect(await screen.findByText("PRD-ALL-0001")).toBeInTheDocument();
    await user.click(screen.getByRole("tab", { name: new RegExp(`^${S.tabs.orders}`) }));
    await user.click(screen.getByRole("tab", { name: S.tabs.all }));
    expect(await screen.findByText("PRD-ALL-0001")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: new RegExp(O.drawUp) })).not.toBeInTheDocument();
  });

  // Bộ quyền BO-1 của Sale có `production-schedule:VIEW_PAGE` (họ dùng nó cho "Tiến độ đơn của khách"); người chỉ có
  // quyền Đơn sản xuất mà không có lịch là Quản lý kho trong bộ quyền test
  it("người không xem được lịch (Quản lý kho): chỉ danh sách, không có tab", async () => {
    setup(PRODUCTION_ACTORS.warehouseManager);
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

describe("Tab Tất cả theo chuẩn danh sách (backoffice-erp-ui A)", () => {
  it("lọc Trạng thái trên header gửi đúng tham số BE, có chip và cột Thao tác với Xem chi tiết", async () => {
    const user = userEvent.setup();
    const { get } = setup(PRODUCTION_ACTORS.salesManager, "?tab=all");
    await screen.findByText("PRD-ALL-0001");
    expect(screen.getByRole("columnheader", { name: O.actions })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: `Lọc ${O.column.status}` }));
    await user.click(await screen.findByRole("option", { name: "Đang sản xuất" }));
    await waitFor(() =>
      expect(
        get.mock.calls.filter(([url]) => url === "/production-orders").at(-1)?.[1],
      ).toMatchObject({ params: { status: "IN_PRODUCTION" } }),
    );
    // Viên "Trạng thái **Đang sản xuất**" của thanh cấu hình, nút X bỏ riêng
    const clear = await screen.findByRole("button", { name: `Xoá ${O.statusFilter}` });
    expect(clear.parentElement).toHaveTextContent(`${O.statusFilter}Đang sản xuất`);
  });
});
