import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { PLATE_PRICE_PERMISSIONS as P } from "@/constants";
import { PLATE_PRICE_ERRORS as E, PLATE_PRICE_LABELS as L } from "@/constants/labels-plate-price";
import { PLATE_PRICE_API as A } from "@/constants/plate-price";
import { apiError, bePage, mockApi, renderScreen } from "@/test/api-screen";
import { clickRowAction, pickOption } from "@/test/ui-actions";

import { PlatePricePage } from "..";
import { change, CUP_PP, GENERAL_ID, OWN_ID, priceList } from "./fixtures";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/admin/plate-prices",
  useSearchParams: () => new URLSearchParams(),
}));
afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

const get = { [A.list]: () => priceList, [A.changes]: () => bePage([change]) };
const viewer = { extra: [P.viewPage, P.read] };
const editor = { extra: [P.viewPage, P.read, P.update] };

const rowOf = async (name: string) => {
  const table = await screen.findByRole("table", { name: L.prices });
  const row = within(table)
    .getAllByRole("row")
    .find((line) => line.textContent?.includes(name));
  if (!row) throw new Error(`No row ${name}`);
  return row;
};
const openDialog = async (
  user: ReturnType<typeof userEvent.setup>,
  row: string,
  action: string,
) => {
  await clickRowAction(user, action, await rowOf(row));
  return within(await screen.findByRole("dialog"));
};

describe("bảng giá khuôn: xem", () => {
  it.each(["SALES_STAFF", "PRODUCTION_COORDINATOR", "ACCOUNTANT"] as const)(
    "%s: thấy giá, giá riêng, bộ chờ giá, lịch sử; không nút sửa",
    async (role) => {
      mockApi(role, { get }, viewer);
      renderScreen(<PlatePricePage />, role);
      const general = await rowOf("In flexoTất cả");
      expect(within(general).getByText("500.000 ₫")).toBeInTheDocument();
      expect(within(general).getByText("Quản lý KD")).toBeInTheDocument();
      expect(within(await rowOf("Ly nhựa PET")).getByText("600.000 ₫")).toBeInTheDocument();
      const unpriced = await rowOf("In offset khô");
      expect(within(unpriced).getByText("Chưa có giá")).toBeInTheDocument();
      expect(within(unpriced).getByText("Chờ giá: 2 bộ")).toBeInTheDocument();
      expect(screen.getAllByText(/Chờ giá/)).toHaveLength(1);
      await userEvent.click(screen.getByRole("button", { name: L.history }));
      expect(await screen.findByText("Giá xưởng tăng")).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: /^Thao tác/ })).not.toBeInTheDocument();
      expect(screen.queryByText(L.action)).not.toBeInTheDocument();
      // The method's code never shows
      expect(screen.queryByText(/FLEXO|DRY_OFFSET/)).not.toBeInTheDocument();
    },
  );

  it("không READ: trang 403, không gọi API", async () => {
    const { get: request } = mockApi("WAREHOUSE_STAFF", { get });
    renderScreen(<PlatePricePage />, "WAREHOUSE_STAFF");
    await screen.findByRole("alert");
    expect(request.mock.calls.some(([url]) => url === A.list)).toBe(false);
  });

  it("lỗi tải: hiện lỗi kèm Thử lại, lịch sử vẫn đọc được", async () => {
    mockApi(
      "SALES_MANAGER",
      { get: { ...get, [A.list]: () => Promise.reject(apiError(503, "BACKEND_UNAVAILABLE")) } },
      editor,
    );
    renderScreen(<PlatePricePage />, "SALES_MANAGER");
    expect(await screen.findByRole("button", { name: "Thử lại" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: L.history }));
    expect(await screen.findByText("Giá xưởng tăng")).toBeInTheDocument();
  });

  it("lịch sử đóng sẵn, mở mới tải; trống thì nói chưa có dữ liệu", async () => {
    const { get: request } = mockApi(
      "SALES_MANAGER",
      { get: { ...get, [A.changes]: () => bePage([]) } },
      editor,
    );
    renderScreen(<PlatePricePage />, "SALES_MANAGER");
    await rowOf("Ly nhựa PET");
    expect(request.mock.calls.some(([url]) => url === A.changes)).toBe(false);
    await userEvent.click(screen.getByRole("button", { name: L.history }));
    expect(await screen.findByText(L.empty)).toBeInTheDocument();
  });
});

describe("bảng giá khuôn: sửa", () => {
  it("đặt giá đầu tiên của một cách in: PUT không version", async () => {
    const user = userEvent.setup();
    const { put } = mockApi("SALES_MANAGER", { get, put: { [A.list]: () => priceList } }, editor);
    renderScreen(<PlatePricePage />, "SALES_MANAGER");
    const dialog = await openDialog(user, "In offset khô", L.setPrice);
    const save = dialog.getByRole("button", { name: L.save });
    expect(save).toBeDisabled();
    const money = dialog.getByRole("textbox", { name: /Đơn giá/ });
    await user.type(money, "0");
    expect(await dialog.findByText("Đơn giá lớn hơn 0")).toBeInTheDocument();
    await user.clear(money);
    await user.type(money, "450000");
    await user.click(save);
    await waitFor(() =>
      expect(put).toHaveBeenCalledWith(A.list, {
        methodCode: "DRY_OFFSET",
        productTypeId: null,
        unitPrice: 450000,
        version: null,
        note: null,
      }),
    );
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("sửa giá: đúng giá cũ thì chưa lưu được; gửi version đã đọc và ghi chú", async () => {
    const user = userEvent.setup();
    const { put } = mockApi("SALES_MANAGER", { get, put: { [A.list]: () => priceList } }, editor);
    renderScreen(<PlatePricePage />, "SALES_MANAGER");
    const dialog = await openDialog(user, "In flexoTất cả", L.editPrice);
    const save = dialog.getByRole("button", { name: L.save });
    expect(save).toBeDisabled();
    const money = dialog.getByRole("textbox", { name: /Đơn giá/ });
    await user.clear(money);
    await user.type(money, "550000");
    await user.type(dialog.getByLabelText(L.note), " Giá mới ");
    await user.click(save);
    await waitFor(() =>
      expect(put).toHaveBeenCalledWith(A.list, {
        methodCode: "FLEXO",
        productTypeId: null,
        unitPrice: 550000,
        version: 2,
        note: "Giá mới",
      }),
    );
  });

  it("thêm giá riêng: chỉ chọn được loại chưa có giá riêng", async () => {
    const user = userEvent.setup();
    const { put } = mockApi("SALES_MANAGER", { get, put: { [A.list]: () => priceList } }, editor);
    renderScreen(<PlatePricePage />, "SALES_MANAGER");
    const dialog = await openDialog(user, "In flexoTất cả", L.addTypePrice);
    await user.type(dialog.getByRole("textbox", { name: /Đơn giá/ }), "700000");
    expect(dialog.getByRole("button", { name: L.save })).toBeDisabled();
    await user.click(dialog.getByRole("combobox", { name: /Loại sản phẩm/ }));
    expect(screen.queryByRole("option", { name: "Ly nhựa PET" })).not.toBeInTheDocument();
    await user.keyboard("{Escape}");
    await pickOption(user, /Loại sản phẩm/, "Ly nhựa PP");
    await user.click(dialog.getByRole("button", { name: L.save }));
    await waitFor(() =>
      expect(put).toHaveBeenCalledWith(A.list, {
        methodCode: "FLEXO",
        productTypeId: CUP_PP,
        unitPrice: 700000,
        version: null,
        note: null,
      }),
    );
  });

  it("xoá giá riêng: hỏi lại, gửi version", async () => {
    const user = userEvent.setup();
    const { delete: remove } = mockApi(
      "SALES_MANAGER",
      { get, delete: { [A.one(OWN_ID)]: () => priceList } },
      editor,
    );
    renderScreen(<PlatePricePage />, "SALES_MANAGER");
    const dialog = await openDialog(user, "Ly nhựa PET", L.removePrice);
    expect(dialog.getByText(/600\.000/)).toBeInTheDocument();
    await user.click(dialog.getByRole("button", { name: L.removePrice }));
    await waitFor(() =>
      expect(remove).toHaveBeenCalledWith(A.one(OWN_ID), { params: { version: 0 } }),
    );
    expect(remove).not.toHaveBeenCalledWith(A.one(GENERAL_ID), expect.anything());
  });

  it("409 OPTIMISTIC_LOCK: hộp còn mở, nói người khác vừa sửa, tải lại bảng", async () => {
    const user = userEvent.setup();
    const { get: request } = mockApi(
      "SALES_MANAGER",
      { get, put: { [A.list]: () => Promise.reject(apiError(409, "OPTIMISTIC_LOCK")) } },
      editor,
    );
    renderScreen(<PlatePricePage />, "SALES_MANAGER");
    const dialog = await openDialog(user, "In offset khô", L.setPrice);
    const reads = () => request.mock.calls.filter(([url]) => url === A.list).length;
    const before = reads();
    await user.type(dialog.getByRole("textbox", { name: /Đơn giá/ }), "450000");
    await user.click(dialog.getByRole("button", { name: L.save }));
    expect(await dialog.findByText(E.OPTIMISTIC_LOCK)).toBeInTheDocument();
    await waitFor(() => expect(reads()).toBeGreaterThan(before));
  });
});
