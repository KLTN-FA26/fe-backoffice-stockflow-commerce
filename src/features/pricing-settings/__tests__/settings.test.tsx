import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  PRICING_LABELS as L,
  PRICING_MESSAGES as M,
  PRICING_ERRORS,
} from "@/constants/labels-pricing-settings";
import { PRICING_API as A, PRICING_SETTINGS_PERMISSIONS as P } from "@/constants/pricing-settings";

import { ApiError } from "@/lib/api/error";

import { PricingSettingsPage } from "..";
import { plateForm, thresholdForm } from "../schemas";
import { bePage, mockApi, renderScreen } from "@/test/api-screen";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/admin/pricing-settings",
  useSearchParams: () => new URLSearchParams(),
}));
afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
  document.getElementById("header-actions")?.remove();
});
const threshold = { thresholdPercent: 10, version: 2, updatedAt: null, updatedByName: null };
const row = {
  id: "plate-1",
  productId: null,
  productCode: null,
  productName: null,
  colourCount: null,
  amount: 300000,
  taxRatePercent: null,
  version: 1,
  updatedAt: "2026-12-03T02:00:00Z",
  updatedByName: "QLKD",
};
const get = {
  [A.threshold]: () => threshold,
  [A.thresholdChanges]: () =>
    bePage([
      {
        id: "change-1",
        changedAt: "2026-12-03T02:00:00Z",
        changedById: "u1",
        changedByName: "QLKD",
        thresholdBefore: 5,
        thresholdAfter: 10,
        note: "Điều chỉnh ngưỡng",
      },
    ]),
  [A.plateFees]: () => [row],
  [A.plateChanges]: () =>
    bePage([
      {
        id: "pc1",
        plateFeeDefaultId: row.id,
        productId: null,
        colourCount: null,
        action: "UPDATE",
        amountBefore: 200000,
        amountAfter: 300000,
        taxRateBefore: null,
        taxRateAfter: null,
        changedAt: row.updatedAt,
        changedById: "u1",
        changedByName: "QLKD",
        note: "Giá khuôn mới",
      },
    ]),
};
describe("cài đặt giá", () => {
  it("Sale đọc ngưỡng và nhật ký; không có nút sửa", async () => {
    mockApi("SALES_STAFF", { get }, { extra: [P.read] });
    renderScreen(<PricingSettingsPage />, "SALES_STAFF");
    expect(await screen.findByText("Điều chỉnh ngưỡng")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: L.edit })).not.toBeInTheDocument();
  });
  it("không READ không gọi endpoint giá", async () => {
    const { get: request } = mockApi("ACCOUNTANT", { get });
    renderScreen(<PricingSettingsPage />, "ACCOUNTANT");
    await screen.findByRole("alert");
    expect(request.mock.calls.some(([url]) => url === A.threshold)).toBe(false);
  });
  it("QLKD phải nhập lý do; lưu đúng version và phần trăm", async () => {
    const user = userEvent.setup();
    const { put } = mockApi(
      "SALES_MANAGER",
      { get, put: { [A.threshold]: () => ({ ...threshold, version: 3 }) } },
      { extra: [P.read, P.update] },
    );
    renderScreen(<PricingSettingsPage />, "SALES_MANAGER");
    await user.click(await screen.findByRole("button", { name: L.edit }));
    const dialog = within(screen.getByRole("dialog"));
    expect(dialog.getByRole("button", { name: L.save })).toBeDisabled();
    await user.clear(dialog.getByLabelText(L.percent, { exact: false }));
    await user.type(dialog.getByLabelText(L.percent, { exact: false }), "12,5");
    await user.type(dialog.getByLabelText(L.note, { exact: false }), "Giá thay đổi");
    await user.click(dialog.getByRole("button", { name: L.save }));
    await waitFor(() =>
      expect(put).toHaveBeenCalledWith(A.threshold, {
        version: 2,
        thresholdPercent: 12.5,
        note: "Giá thay đổi",
      }),
    );
  });
  it("lỗi optimistic lock hiện tiếng Việt trong dialog", async () => {
    const user = userEvent.setup();
    mockApi(
      "SALES_MANAGER",
      {
        get,
        put: {
          [A.threshold]: () => {
            throw new ApiError(409, "OPTIMISTIC_LOCK", "Phiên bản đã thay đổi");
          },
        },
      },
      { extra: [P.read, P.update] },
    );
    renderScreen(<PricingSettingsPage />, "SALES_MANAGER");
    await user.click(await screen.findByRole("button", { name: L.edit }));
    await user.type(screen.getByLabelText(L.note, { exact: false }), "Kiểm lại");
    await user.click(screen.getByRole("button", { name: L.save }));
    expect(await screen.findByText(PRICING_ERRORS.OPTIMISTIC_LOCK)).toBeInTheDocument();
  });
  it("phí khuôn chung / thuế chuẩn, Sale chỉ xem; lịch sử trong tab", async () => {
    const user = userEvent.setup();
    mockApi("SALES_STAFF", { get }, { extra: [P.read] });
    renderScreen(<PricingSettingsPage />, "SALES_STAFF", "?pricingTab=plates");
    expect(await screen.findByText(L.allProducts)).toBeInTheDocument();
    expect(screen.getByText(L.standardTax)).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: L.action, expanded: false }),
    ).not.toBeInTheDocument();
    await user.click(screen.getByRole("tab", { name: L.plateHistory }));
    expect(await screen.findByText("Giá khuôn mới")).toBeInTheDocument();
  });
  it("tạo phí khuôn: duplicate key hiện trên form, giữ dữ liệu", async () => {
    const target = document.createElement("div");
    target.id = "header-actions";
    document.body.append(target);
    const user = userEvent.setup();
    mockApi(
      "SALES_MANAGER",
      {
        get,
        post: {
          [A.plateFees]: () => {
            throw new ApiError(409, "PLATE_FEE_DEFAULT_DUPLICATE", "Duplicate");
          },
        },
      },
      { extra: [P.read, P.update] },
    );
    renderScreen(<PricingSettingsPage />, "SALES_MANAGER", "?pricingTab=plates");
    await user.click(await screen.findByRole("button", { name: L.create }));
    await user.type(screen.getByLabelText(L.amount, { exact: false }), "300000");
    await user.click(screen.getByRole("button", { name: L.save }));
    expect((await screen.findAllByText(M.duplicate)).length).toBeGreaterThan(0);
    expect(screen.getByLabelText(L.colours)).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByLabelText(L.amount, { exact: false })).toHaveValue("300000");
  });
});
it("validation: ngưỡng <100, hai số thập phân; màu 1..12; tiền nguyên", () => {
  for (const value of ["100", "-1", "1.001", ""])
    expect(thresholdForm.safeParse({ thresholdPercent: value, note: "Lý do" }).success).toBe(false);
  const plate = { productId: "", colourCount: "", amount: "0", taxRatePercent: "", note: "" };
  expect(plateForm.safeParse(plate).success).toBe(true);
  for (const value of ["0", "13", "1.5"])
    expect(plateForm.safeParse({ ...plate, colourCount: value }).success).toBe(false);
  expect(plateForm.safeParse({ ...plate, amount: "0.5" }).success).toBe(false);
});
