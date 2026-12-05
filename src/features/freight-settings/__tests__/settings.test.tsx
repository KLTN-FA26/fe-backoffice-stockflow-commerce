/**
 * Tham số vận chuyển (QUYET-DINH VC-13, VC-14; HOP-DONG-API §3.2 S4–S6): công tắc ghép đơn chỉ hiện với quyền đọc của nó
 * và chỉ Quản trị bật / tắt. Ô "% dự phòng" (S1–S3) đã bỏ cùng ngân sách xe của báo giá (quyết định chủ dự án 05/12).
 */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { FREIGHT_SETTINGS_LABELS as L } from "@/constants/labels-freight";
import {
  CONSOLIDATION_SETTING_PERMISSIONS as CS,
  FREIGHT_BUDGET_SETTING_PERMISSIONS as BS,
} from "@/constants/permissions";

import { bePage, mockApi, renderScreen } from "@/test/api-screen";

import { FreightSettingsPage } from "..";
import { allowedSettingActions } from "../lifecycle";

import type { PermissionCode } from "@/lib/auth";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/admin/freight-settings",
  useSearchParams: () => new URLSearchParams(),
}));

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

/** S1–S3, gone with the vehicle budget: the page must never call them. */
const BUDGET = "/freight-settings/budget";
const SWITCH = "/fulfillment/consolidation-setting";
const routes = {
  [SWITCH]: () => ({ consolidationAllowed: false, version: 0 }),
  [`${SWITCH}/changes`]: () => bePage([]),
};

const panelOf = async (title: string) => within(await screen.findByRole("region", { name: title }));

describe("tham số vận chuyển — action-gating theo mã quyền", () => {
  it("Sale (chỉ READ bảng giá): không còn ô % dự phòng và nhật ký của nó, không gọi S1–S3; không thấy công tắc", async () => {
    const { get } = mockApi("SALES_STAFF", { get: routes }, { extra: [BS.read] });
    renderScreen(<FreightSettingsPage />, "SALES_STAFF");
    await waitFor(() => expect(get).toHaveBeenCalled());
    expect(screen.queryByText("% dự phòng")).not.toBeInTheDocument();
    expect(screen.queryByText("Nhật ký đổi % dự phòng")).not.toBeInTheDocument();
    expect(get.mock.calls.filter(([url]) => String(url).startsWith(BUDGET))).toEqual([]);
    expect(screen.queryByRole("region", { name: L.switchTitle })).not.toBeInTheDocument();
    // Gộp địa chỉ kho 05/12: không còn bảng "Điểm xuất phát kho" / lịch sử của nó, không gọi /freight-settings/origins.
    expect(screen.queryByText("Điểm xuất phát kho")).not.toBeInTheDocument();
    expect(screen.queryByText("Lịch sử đổi điểm xuất phát")).not.toBeInTheDocument();
    expect(get.mock.calls.filter(([url]) => String(url).includes("/origins"))).toEqual([]);
  });

  it("Quản trị (UPDATE công tắc): bật gửi {version, consolidationAllowed: true}", async () => {
    const user = userEvent.setup();
    const { put } = mockApi(
      "SALES_MANAGER",
      {
        get: routes,
        put: { [SWITCH]: () => ({ consolidationAllowed: true, version: 1 }) },
      },
      { extra: [CS.read, CS.update] },
    );
    renderScreen(<FreightSettingsPage />, "SALES_MANAGER");
    await user.click(await (await panelOf(L.switchTitle)).findByRole("button", { name: L.turnOn }));
    const dialog = await screen.findByRole("dialog", { name: L.turnOnTitle });
    await user.click(within(dialog).getByRole("button", { name: L.turnOn }));
    await waitFor(() =>
      expect(put).toHaveBeenCalledWith(SWITCH, {
        version: 0,
        consolidationAllowed: true,
        note: undefined,
      }),
    );
  });

  it("không giữ quyền đọc nào → báo thiếu quyền, không gọi BE", async () => {
    const { get } = mockApi("SALES_MANAGER", { get: routes });
    renderScreen(<FreightSettingsPage />, "SALES_MANAGER");
    expect(await screen.findByText(L.noReadDescription)).toBeInTheDocument();
    const settingCalls = get.mock.calls.filter(([url]) =>
      ["/freight-settings", SWITCH].some((prefix) => String(url).startsWith(prefix)),
    );
    expect(settingCalls).toEqual([]);
  });

  it("allowedSettingActions theo mã quyền, không theo vai trò", () => {
    const canWith =
      (...codes: PermissionCode[]) =>
      (code: PermissionCode) =>
        codes.includes(code);
    expect(allowedSettingActions(canWith(BS.read))).toEqual(["readBudget"]);
    expect(allowedSettingActions(canWith(BS.read, BS.update, CS.read))).toEqual([
      "readBudget",
      "editBudget",
      "readSwitch",
    ]);
    expect(allowedSettingActions(canWith(CS.read, CS.update))).toEqual([
      "readSwitch",
      "editSwitch",
    ]);
    expect(allowedSettingActions(canWith())).toEqual([]);
  });
});
