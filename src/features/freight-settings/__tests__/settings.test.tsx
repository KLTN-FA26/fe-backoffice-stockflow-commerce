/**
 * Tham số vận chuyển (QUYET-DINH VC-13; HOP-DONG-API §3.2 S4–S6; BE #569 bỏ ngân sách / ngưỡng duyệt): công tắc ghép đơn chỉ
 * hiện với quyền đọc của nó và chỉ Quản trị bật / tắt.
 */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { FREIGHT_SETTINGS_LABELS as L } from "@/constants/labels-freight";
import { CONSOLIDATION_SETTING_PERMISSIONS as CS } from "@/constants/permissions";

import { bePage, mockApi, renderScreen } from "@/test/api-screen";

import { FreightSettingsPage } from "..";
import { allowedSettingActions } from "../lifecycle";
import { consolidationSettingInputSchema } from "../schemas";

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

const SWITCH = "/fulfillment/consolidation-setting";
const change = {
  id: "c-1",
  changedAt: "2026-12-01T02:00:00Z",
  changedById: "u-1",
  changedByName: "Quản trị Minh",
  allowedBefore: false,
  allowedAfter: true,
  note: "Mở ghép đơn mùa cao điểm",
};
const routes = {
  [SWITCH]: () => ({ consolidationAllowed: false, version: 0 }),
  [`${SWITCH}/changes`]: () => bePage([change]),
};

const panel = (title: string) => within(screen.getByRole("region", { name: title }));
const panelOf = async (title: string) => within(await screen.findByRole("region", { name: title }));

describe("tham số vận chuyển — action-gating theo mã quyền", () => {
  it("chỉ READ công tắc: thấy trạng thái và nhật ký, không có nút bật / tắt; không có thẻ ngân sách", async () => {
    mockApi("SALES_MANAGER", { get: routes }, { extra: [CS.read] });
    renderScreen(<FreightSettingsPage />, "SALES_MANAGER");
    expect(await (await panelOf(L.switchTitle)).findByText(L.switchOff)).toBeInTheDocument();
    expect(panel(L.switchTitle).queryByRole("button", { name: L.turnOn })).not.toBeInTheDocument();
    expect(await screen.findByText("Mở ghép đơn mùa cao điểm")).toBeInTheDocument();
    expect(screen.queryByText(/dự phòng|ngưỡng duyệt/i)).not.toBeInTheDocument();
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
    expect(get.mock.calls.filter(([url]) => url === SWITCH)).toEqual([]);
  });

  it("allowedSettingActions theo mã quyền, không theo vai trò", () => {
    const canWith =
      (...codes: PermissionCode[]) =>
      (code: PermissionCode) =>
        codes.includes(code);
    expect(allowedSettingActions(canWith(CS.read))).toEqual(["readSwitch"]);
    expect(allowedSettingActions(canWith(CS.read, CS.update))).toEqual([
      "readSwitch",
      "editSwitch",
    ]);
    expect(allowedSettingActions(canWith())).toEqual([]);
  });
});

describe("schema — công tắc ghép đơn (S5)", () => {
  it("thân PUT `.strict()`: không nhận trường lạ; ghi chú trắng → vắng; > 500 ký tự bị từ chối", () => {
    const body = { version: 1, consolidationAllowed: true };
    expect(consolidationSettingInputSchema.parse({ ...body, note: "  " }).note).toBeUndefined();
    expect(consolidationSettingInputSchema.safeParse({ ...body, extra: true }).success).toBe(false);
    expect(
      consolidationSettingInputSchema.safeParse({ ...body, note: "x".repeat(501) }).success,
    ).toBe(false);
  });
});
