import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { UI_LABELS } from "@/constants";
import { PRICING_MESSAGES } from "@/constants/labels-pricing-settings";

import { ApiError } from "@/lib/api/error";
import { renderWithProviders } from "@/test/render";

import { WarehouseCreateDialog } from "./WarehouseCreateDialog";

import type { WarehouseCreateBody } from "@/features/warehouse-map/types";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

type Handlers = {
  onSuccess: (w: { id: string; prefix: string }) => void;
  onError: (e: unknown) => void;
};
const mutate = vi.fn<(body: WarehouseCreateBody, handlers: Handlers) => void>();
vi.mock("@/features/warehouse-map/mutations", () => ({
  useCreateWarehouse: () => ({ mutate, isPending: false }),
}));

const ADDRESS = "Lô CN2, KCN Bắc Thăng Long, Phường Ba Đình, Thành phố Hà Nội";

/** Gợi ý Goong thay API thật: một gợi ý, chọn xong ra toạ độ. */
vi.mock("@/lib/references/address-suggestions", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/references/address-suggestions")>()),
  useAddressSuggestions: (text: string, typing: boolean) => ({
    data:
      typing && text
        ? [
            {
              placeId: "goong-1",
              description: "Lô CN2, KCN Bắc Thăng Long, Phường Ba Đình, Thành phố Hà Nội",
            },
          ]
        : [],
  }),
  fetchAddressPlace: () => Promise.resolve({ lat: 21.1, lng: 105.8 }),
}));

const L = UI_LABELS.warehouseMap;
const ADDRESS_FIELD = new RegExp(L.field.address);

/** Điền đủ form gõ nhiều ký tự qua combobox (cmdk) — chạy chung cả bộ test thì có thể quá 5 giây. */
const FILL_TIMEOUT = 20_000;

async function pickAddress() {
  await userEvent.type(screen.getByRole("combobox", { name: ADDRESS_FIELD }), "Lô");
  await userEvent.click(await screen.findByRole("option", { name: ADDRESS }));
  await waitFor(() => expect(screen.getByText(/Đã xác định vị trí/)).toBeInTheDocument());
}

async function fillWarehouse() {
  await userEvent.type(screen.getByLabelText(/^Prefix mã vị trí/), "hn");
  await userEvent.type(screen.getByLabelText(/Tên kho/), "Kho Hà Nội");
  await userEvent.type(screen.getByLabelText(/Chiều rộng/), "60");
  await userEvent.type(screen.getByLabelText(/Chiều dài/), "40");
}

/** Bấm "Tạo kho" rồi xác nhận ở hộp "Tạo kho?" (địa chỉ không đổi được sau đó). */
async function submitAndConfirm() {
  await userEvent.click(screen.getByRole("button", { name: L.form.submit }));
  expect(await screen.findByText(L.form.addressConfirmDescription)).toBeVisible();
  expect(mutate).not.toHaveBeenCalled();
  const confirm = screen.getAllByRole("button", { name: L.form.submit }).at(-1);
  if (!confirm) throw new Error("Missing confirm button");
  await userEvent.click(confirm);
  await waitFor(() => expect(mutate).toHaveBeenCalledTimes(1));
}

beforeEach(() => {
  // jsdom không có ResizeObserver / scrollIntoView mà `cmdk` dùng
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  Element.prototype.scrollIntoView ??= () => {};
  push.mockReset();
  mutate.mockReset();
});

describe("modal khai báo kho mới", () => {
  it("form trống → Huỷ đóng ngay; không hiện mô tả dài", async () => {
    const onClose = vi.fn();
    renderWithProviders(<WarehouseCreateDialog onClose={onClose} />);
    expect(screen.queryByText(/Khai báo kho với bản đồ trống/)).toBeNull();
    expect(screen.queryByText(/Nhập chiều rộng và chiều dài/)).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Huỷ" }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it.each(["Huỷ", "Esc", "ngoài"])("form đã đổi → %s hỏi trước khi bỏ", async (method) => {
    const onClose = vi.fn();
    renderWithProviders(<WarehouseCreateDialog onClose={onClose} />);
    await userEvent.type(screen.getByLabelText(/Tên kho/), "Kho Hà Nội");
    if (method === "Huỷ") await userEvent.click(screen.getByRole("button", { name: "Huỷ" }));
    else if (method === "Esc") await userEvent.keyboard("{Escape}");
    else {
      // Overlay không có role / nhãn truy cập.
      const overlay = document.querySelector('[data-slot="dialog-overlay"]');
      if (!(overlay instanceof HTMLElement)) throw new Error("Missing dialog overlay");
      await userEvent.click(overlay);
    }
    expect(await screen.findByRole("dialog", { name: L.form.discardTitle })).toBeVisible();
    expect(onClose).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Quay lại" }));
    expect(screen.getByLabelText(/Tên kho/)).toHaveValue("Kho Hà Nội");
    await userEvent.click(screen.getByRole("button", { name: "Huỷ" }));
    await userEvent.click(screen.getByRole("button", { name: L.form.discard }));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(mutate).not.toHaveBeenCalled();
  });

  it("chỉ gõ ô địa chỉ → Esc hỏi trước khi bỏ", async () => {
    const onClose = vi.fn();
    renderWithProviders(<WarehouseCreateDialog onClose={onClose} />);
    await userEvent.type(screen.getByRole("combobox", { name: ADDRESS_FIELD }), "x");
    // Esc đầu đóng gợi ý; Esc tiếp yêu cầu đóng form.
    await userEvent.keyboard("{Escape}{Escape}");
    expect(await screen.findByRole("dialog", { name: L.form.discardTitle })).toBeVisible();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("một ô địa chỉ Goong, hint ngắn; không còn ô tỉnh / xã / số nhà", () => {
    renderWithProviders(<WarehouseCreateDialog onClose={() => {}} />);
    expect(screen.getByRole("combobox", { name: ADDRESS_FIELD })).toBeInTheDocument();
    expect(screen.getByText(L.form.addressHint)).toBeVisible();
    expect(screen.queryByRole("combobox", { name: /Tỉnh \/ thành phố/ })).toBeNull();
    expect(screen.queryByLabelText(/Số nhà, tên đường/)).toBeNull();
  });

  it(
    "bấm Tạo kho khi thiếu ô bắt buộc → báo lỗi tại ô, con trỏ về ô thiếu đầu tiên; đủ thì gửi chữ + toạ độ Goong",
    async () => {
      renderWithProviders(<WarehouseCreateDialog onClose={() => {}} />);
      expect(screen.getByRole("dialog", { name: "Khai báo kho mới" })).toBeInTheDocument();
      await userEvent.click(screen.getByRole("button", { name: L.form.submit }));
      await waitFor(() => expect(document.getElementById("wh-prefix")).toHaveFocus());
      expect(screen.getAllByText("Bắt buộc nhập.").length).toBeGreaterThan(0);
      expect(mutate).not.toHaveBeenCalled();
      await fillWarehouse();
      await pickAddress();
      // Xem trước mã bin theo prefix đang nhập (BR-10)
      expect(screen.getByText("HN-A01-1-01")).toBeInTheDocument();
      await submitAndConfirm();
      expect(mutate.mock.calls[0]?.[0]).toEqual({
        prefix: "HN",
        name: "Kho Hà Nội",
        address: ADDRESS,
        latitude: 21.1,
        longitude: 105.8,
        geoSource: "GOONG",
        returnAddress: null,
        mapUnit: "M",
        mapWidth: 60,
        mapHeight: 40,
      });
    },
    FILL_TIMEOUT,
  );

  it(
    "chưa chọn điểm Goong → lỗi tại ô địa chỉ, con trỏ về đó, chưa tạo kho",
    async () => {
      renderWithProviders(<WarehouseCreateDialog onClose={() => {}} />);
      await fillWarehouse();
      await userEvent.type(screen.getByRole("combobox", { name: ADDRESS_FIELD }), "x");
      await userEvent.keyboard("{Escape}");
      await userEvent.click(screen.getByRole("button", { name: L.form.submit }));
      expect(await screen.findByText(PRICING_MESSAGES.point)).toBeVisible();
      await waitFor(() =>
        expect(screen.getByRole("combobox", { name: ADDRESS_FIELD })).toHaveFocus(),
      );
      expect(screen.queryByText(L.form.addressConfirmDescription)).toBeNull();
      expect(mutate).not.toHaveBeenCalled();
    },
    FILL_TIMEOUT,
  );

  it('lưu ý prefix không hiện sẵn — bấm "?" cạnh nhãn mới hiện', async () => {
    renderWithProviders(<WarehouseCreateDialog onClose={() => {}} />);
    expect(screen.queryByText(/A–Z, 0–9/)).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Lưu ý: Prefix mã vị trí" }));
    expect(await screen.findByText(/A–Z, 0–9/)).toBeInTheDocument();
  });

  it(
    "prefix trùng (409) → lỗi hiện ngay tại ô prefix, modal vẫn mở",
    async () => {
      const onClose = vi.fn();
      renderWithProviders(<WarehouseCreateDialog onClose={onClose} />);
      await fillWarehouse();
      await pickAddress();
      await submitAndConfirm();
      mutate.mock.calls[0]?.[1].onError(
        new ApiError(409, "WAREHOUSE_PREFIX_ALREADY_EXISTS", "This prefix is already in use"),
      );
      expect(await screen.findByText(/Prefix này đã được kho khác dùng/)).toBeInTheDocument();
      expect(onClose).not.toHaveBeenCalled();
    },
    FILL_TIMEOUT,
  );

  it(
    "BE thiếu điểm (400 WAREHOUSE_ADDRESS_POINT_REQUIRED) → câu tiếng Việt, modal vẫn mở",
    async () => {
      const onClose = vi.fn();
      renderWithProviders(<WarehouseCreateDialog onClose={onClose} />);
      await fillWarehouse();
      await pickAddress();
      await submitAndConfirm();
      mutate.mock.calls[0]?.[1].onError(
        new ApiError(400, "WAREHOUSE_ADDRESS_POINT_REQUIRED", "Choose the address"),
      );
      expect(await screen.findByText("Chọn địa chỉ kho trên bản đồ Goong")).toBeInTheDocument();
      expect(onClose).not.toHaveBeenCalled();
    },
    FILL_TIMEOUT,
  );

  it(
    "tạo xong → đóng modal và mở bản đồ của kho mới (không còn bước đặt điểm sau khi tạo)",
    async () => {
      const onClose = vi.fn();
      renderWithProviders(<WarehouseCreateDialog onClose={onClose} />);
      await fillWarehouse();
      await pickAddress();
      await submitAndConfirm();
      mutate.mock.calls[0]?.[1].onSuccess({ id: "wh-new", prefix: "HN" });
      expect(onClose).toHaveBeenCalled();
      // URL theo prefix kho (duy nhất, không đổi — BR-13), vào thẳng kho mới, không qua bước chọn kho
      expect(push).toHaveBeenCalledWith("/admin/warehouse-map/HN");
    },
    FILL_TIMEOUT,
  );
});
