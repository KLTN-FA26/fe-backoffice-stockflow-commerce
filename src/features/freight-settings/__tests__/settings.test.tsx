/**
 * Tham số vận chuyển (QUYET-DINH VC-13, VC-14; HOP-DONG-API §3.2 S1–S6): Sale chỉ xem % dự phòng, Quản lý kinh
 * doanh sửa (có nhật ký), công tắc ghép đơn chỉ hiện với quyền đọc của nó và chỉ Quản trị bật / tắt.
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
import { budgetSettingFormSchema, budgetSettingInputSchema } from "../schemas";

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

const BUDGET = "/freight-settings/budget";
const SWITCH = "/fulfillment/consolidation-setting";
const setting = {
  contingencyPercent: 10,
  version: 2,
  updatedAt: "2026-12-01T02:00:00Z",
  updatedByName: "QLKD Minh",
};
const change = {
  id: "c-1",
  changedAt: "2026-12-01T02:00:00Z",
  changedById: "u-1",
  changedByName: "QLKD Minh",
  contingencyBefore: 5,
  contingencyAfter: 10,
  note: "Giá xăng tăng",
};
const routes = {
  [BUDGET]: () => setting,
  [`${BUDGET}/changes`]: () => bePage([change]),
  [SWITCH]: () => ({ consolidationAllowed: false, version: 0 }),
  [`${SWITCH}/changes`]: () => bePage([]),
};

const panel = (title: string) => within(screen.getByRole("region", { name: title }));
const panelOf = async (title: string) => within(await screen.findByRole("region", { name: title }));

describe("tham số vận chuyển — action-gating theo mã quyền", () => {
  it("Sale (chỉ READ ngân sách): thấy % dự phòng, nhật ký; không có nút Sửa; không thấy công tắc", async () => {
    mockApi("SALES_STAFF", { get: routes }, { extra: [BS.read] });
    renderScreen(<FreightSettingsPage />, "SALES_STAFF");
    expect(await screen.findByRole("region", { name: L.budgetTitle })).toBeInTheDocument();
    // Lần tải đầu: khung panel với ô thông số giả, rồi số thật
    expect(await panel(L.budgetTitle).findAllByText("10%")).toHaveLength(1);
    expect(panel(L.budgetTitle).queryByRole("button", { name: L.edit })).not.toBeInTheDocument();
    expect(await screen.findByText("Giá xăng tăng")).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: L.switchTitle })).not.toBeInTheDocument();
  });

  it("Quản lý kinh doanh (UPDATE): sửa gửi {version, contingencyPercent, note}", async () => {
    const user = userEvent.setup();
    const { put } = mockApi(
      "SALES_MANAGER",
      {
        get: routes,
        put: { [BUDGET]: () => ({ ...setting, contingencyPercent: 12.5, version: 3 }) },
      },
      { extra: [BS.read, BS.update, CS.read] },
    );
    renderScreen(<FreightSettingsPage />, "SALES_MANAGER");
    await user.click(await (await panelOf(L.budgetTitle)).findByRole("button", { name: L.edit }));
    const dialog = await screen.findByRole("dialog");
    const contingency = within(dialog).getByRole("textbox", { name: /% dự phòng/ });
    await user.clear(contingency);
    await user.type(contingency, "12,5");
    await user.type(within(dialog).getByRole("textbox", { name: L.note }), "Giá xăng tăng");
    await user.click(within(dialog).getByRole("button", { name: L.save }));
    await waitFor(() =>
      expect(put).toHaveBeenCalledWith(BUDGET, {
        version: 2,
        contingencyPercent: 12.5,
        note: "Giá xăng tăng",
      }),
    );
    // QLKD đọc được công tắc nhưng không bật / tắt
    expect(await (await panelOf(L.switchTitle)).findByText(L.switchOff)).toBeInTheDocument();
    expect(panel(L.switchTitle).queryByRole("button", { name: L.turnOn })).not.toBeInTheDocument();
  });

  it("QLKD gõ '-1' + Enter: giữ nguyên '-1', báo lỗi dưới ô, không gửi", async () => {
    const user = userEvent.setup();
    const { put } = mockApi(
      "SALES_MANAGER",
      { get: routes, put: { [BUDGET]: () => ({ ...setting, version: 3 }) } },
      { extra: [BS.read, BS.update, CS.read] },
    );
    renderScreen(<FreightSettingsPage />, "SALES_MANAGER");
    await user.click(await (await panelOf(L.budgetTitle)).findByRole("button", { name: L.edit }));
    const dialog = await screen.findByRole("dialog");
    const contingency = within(dialog).getByRole("textbox", { name: /% dự phòng/ });
    await user.clear(contingency);
    await user.type(contingency, "-1{Enter}");
    expect(contingency).toHaveValue("-1");
    expect(await within(dialog).findByText("Từ 0 đến 100")).toBeInTheDocument();
    expect(put).not.toHaveBeenCalled();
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

  it("lần tải đầu: khung panel và ô thông số giả, không skeleton cả trang, chưa có nút Sửa", async () => {
    mockApi(
      "SALES_MANAGER",
      { get: { ...routes, [BUDGET]: () => new Promise<never>(() => {}) } },
      { extra: [BS.read, BS.update] },
    );
    renderScreen(<FreightSettingsPage />, "SALES_MANAGER");
    const budget = await panelOf(L.budgetTitle);
    expect(budget.getByRole("status", { name: L.loading })).toBeInTheDocument();
    expect(budget.queryByRole("button", { name: L.edit })).not.toBeInTheDocument();
    expect(budget.queryByRole("status", { name: "Đang tải nội dung" })).not.toBeInTheDocument();
  });

  it("không giữ quyền đọc nào → báo thiếu quyền, không gọi BE", async () => {
    const { get } = mockApi("SALES_MANAGER", { get: routes });
    renderScreen(<FreightSettingsPage />, "SALES_MANAGER");
    expect(await screen.findByText(L.noReadDescription)).toBeInTheDocument();
    expect(get.mock.calls.filter(([url]) => url === BUDGET)).toEqual([]);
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

describe("schema — VC-14 / §8 O-21: 0..100, tối đa 2 chữ số thập phân", () => {
  it("form: '10', '12,5', '0', '100', '0,29' hợp lệ; '100,01', '-1', '10,255', '' bị từ chối", () => {
    const ok = (value: string) =>
      budgetSettingFormSchema.safeParse({
        contingencyPercent: value,
      }).success;
    for (const value of ["10", "12,5", "0", "100", "0,29"]) expect(ok(value), value).toBe(true);
    for (const value of ["100,01", "-1", "10,255", "", "abc"]) expect(ok(value), value).toBe(false);
  });

  it("thân PUT `.strict()`: không nhận trường lạ; ghi chú trắng → vắng; > 500 ký tự bị từ chối", () => {
    const body = { version: 1, contingencyPercent: 10 };
    expect(budgetSettingInputSchema.parse({ ...body, note: "  " }).note).toBeUndefined();
    expect(budgetSettingInputSchema.safeParse({ ...body, extra: true }).success).toBe(false);
    expect(budgetSettingInputSchema.safeParse({ ...body, note: "x".repeat(501) }).success).toBe(
      false,
    );
    expect(budgetSettingInputSchema.safeParse({ ...body, contingencyPercent: 0.29 }).success).toBe(
      true,
    );
  });
});
